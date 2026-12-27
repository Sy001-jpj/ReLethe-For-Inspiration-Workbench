using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using ScreenLayout = ReLethe.Layout;

namespace ReLethe
{
    // Keep this form unowned so minimizing the desk does not hide quick capture.
    // The widget has no shortcut, file, download or external navigation bridge.
    internal sealed class WidgetWindow : Form
    {
        private sealed class Command
        {
            public string type { get; set; }
            public string action { get; set; }
            public string id { get; set; }
            public string text { get; set; }
            public int dest { get; set; }
            public double x { get; set; }
            public double y { get; set; }
            public double scale { get; set; }
            public int cssWidth { get; set; }
            public int cssHeight { get; set; }
        }

        private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
        private readonly Timer startup = new Timer { Interval = 15000 };
        private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 8192, RecursionLimit = 4 };
        private readonly Action<object> dispatch;
        private readonly Action restore, failedToStart;
        private int contentDpi;
        private int WidgetDpi => contentDpi>0 ? contentDpi : DeviceDpi;
        private readonly string positionFile;
        private string configuration;
        private bool expanded, ready, failed, dragging, moved, layoutPending;
        private enum Popup { None, Jot, Menu }
        private Popup popup;
        private readonly Action<string> menuCommand;
        private Point anchor;
        private PointF grip;

        protected override bool ShowWithoutActivation => true;
        protected override CreateParams CreateParams
        {
            get { var p = base.CreateParams; p.ExStyle |= 0x80; return p; } // WS_EX_TOOLWINDOW
        }

        public WidgetWindow(CoreWebView2Environment env, string site, string data, Screen display, int dpi,
                            string config, Action<object> send, Action activate, Action onFailure, Action<string> onCommand)
        {
            Text = "ReLethe";
            dispatch = send;
            restore = activate;
            menuCommand = onCommand;
            failedToStart = onFailure;
            configuration = config;
            positionFile = Path.Combine(data,"widget-position.txt");
            StartPosition = FormStartPosition.Manual;
            FormBorderStyle = FormBorderStyle.None;
            TopMost = true;
            ShowInTaskbar = false;
            AutoScaleMode = AutoScaleMode.None;
            BackColor = view.DefaultBackgroundColor = Color.FromArgb(18,137,127);
            Controls.Add(view);
            var work = display.WorkingArea;
            anchor = new Point(work.Right-ScreenLayout.Pixels(62,dpi),work.Bottom-ScreenLayout.Pixels(90,dpi));
            try
            {
                if (File.Exists(positionFile))
                {
                    var parts = File.ReadAllText(positionFile).Trim().Split(',');
                    int x, y;
                    if (parts.Length == 2 && int.TryParse(parts[0],out x) && int.TryParse(parts[1],out y))
                    {
                        var pt = new Point(x,y);
                        if (Screen.FromPoint(pt).WorkingArea.Contains(pt)) anchor = pt;
                    }
                }
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            Arrange(dpi);
            Deactivate += (s,e) => {
                if (!IsDisposed && !Disposing && !dragging && popup!=Popup.None) Fold();
            };
            startup.Tick += (s,e) => Fail();
            Shown += (s,e) => {
                contentDpi = CodexSize.WindowDpi(Handle,DeviceDpi);
                Arrange(WidgetDpi); Start(env,site);
            };
            DpiChanged += (s,e) => {
                contentDpi = e.DeviceDpiNew;
                QueueLayout();
            };
            VisibleChanged += (s,e) => { if (Visible && ready) QueueLayout(); };
        }

        private async void Start(CoreWebView2Environment env, string site)
        {
            try
            {
                startup.Start();
                await view.EnsureCoreWebView2Async(env);
                if (IsDisposed || Disposing) return;
                var web = view.CoreWebView2;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.IsWebMessageEnabled = true;
                web.Settings.IsPasswordAutosaveEnabled = false;
                web.Settings.IsGeneralAutofillEnabled = false;
                web.Settings.IsZoomControlEnabled = false;
                web.Settings.IsPinchZoomEnabled = false;
                web.Settings.AreDefaultContextMenusEnabled = false;
                web.Settings.AreBrowserAcceleratorKeysEnabled = false;
                view.ZoomFactor = 1.0;
                web.SetVirtualHostNameToFolderMapping("relethe.example",site,CoreWebView2HostResourceAccessKind.Deny);
                web.NavigationStarting += (s,e) => { e.Cancel = !ScreenLayout.IsWidget(e.Uri); };
                web.NavigationCompleted += (s,e) => {
                    if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled) Fail();
                };
                web.NewWindowRequested += (s,e) => e.Handled = true;
                web.DownloadStarting += (s,e) => e.Cancel = true;
                web.PermissionRequested += (s,e) => e.State = CoreWebView2PermissionState.Deny;
                web.ProcessFailed += (s,e) => {
                    if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Fail();
                };
                web.WebMessageReceived += Receive;
                web.Navigate("https://relethe.example/widget.html?v=" + Application.ProductVersion);
            }
            catch (Exception) { Fail(); }
        }

        public void Configure(string config) { configuration = config; Send(config); }
        public void Send(string message)
        {
            if (!ready || IsDisposed || Disposing || failed) return;
            try
            {
                var web = view.CoreWebView2;
                if (web != null && ScreenLayout.IsWidget(web.Source)) web.PostWebMessageAsString(message);
            }
            catch (Exception) { Fail(); }
        }
        private void Fail()
        {
            if (IsDisposed || Disposing || failed) return;
            failed = true;
            startup.Stop();
            // Dispose outside of the WebView callback.
            BeginInvoke((Action)(() => {
                if (IsDisposed) return;
                failedToStart();
            }));
        }

        private void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (failed || IsDisposed || !ScreenLayout.IsWidget(e.Source) ||
                !ScreenLayout.IsWidget(view.CoreWebView2.Source)) return;
            Command cmd;
            try { cmd = json.Deserialize<Command>(e.TryGetWebMessageAsString()); }
            catch { return; }
            if (cmd == null || (!ready && cmd.type != "ready")) return;
            switch (cmd.type)
            {
                case "ready":
                    if (ready) break;
                    contentDpi = ScreenLayout.WidgetDpi(DeviceDpi,cmd.scale,view.ClientSize,cmd.cssWidth,cmd.cssHeight);
                    startup.Stop(); ready = true; expanded = false; popup = Popup.None; Arrange(WidgetDpi);
                    Send(configuration);
                    break;
                case "scale":
                    int nextDpi = ScreenLayout.WidgetDpi(WidgetDpi,cmd.scale,Size.Empty,0,0);
                    if (contentDpi != nextDpi) { contentDpi = nextDpi; QueueLayout(); }
                    break;
                case "capture":
                    Guid id;
                    if (!Guid.TryParseExact(cmd.id,"D",out id) || string.IsNullOrWhiteSpace(cmd.text) ||
                        cmd.text.Length > 600 || cmd.dest < -1) break;
                    dispatch(new {type="widget-capture",cmd.id,cmd.text,cmd.dest});
                    break;
                case "peek":
                case "menu":
                    if (!Visible || expanded || dragging) break;
                    var requested = cmd.type=="menu" ? Popup.Menu : Popup.Jot;
                    if (popup==requested) break;
                    popup = requested;
                    Activate(); view.Focus(); Arrange(WidgetDpi);
                    break;
                case "unpeek":
                    if (popup!=Popup.None) { popup = Popup.None; Arrange(WidgetDpi); }
                    break;
                case "menu-action":
                    if (!Visible || popup!=Popup.Menu || !WidgetSession.IsCommand(cmd.action)) break;
                    Fold();
                    BeginInvoke((Action)(() => {
                        if (!IsDisposed && !Disposing && Visible) menuCommand(cmd.action);
                    }));
                    break;
                case "expand":
                    if (!Visible || popup!=Popup.Jot) break;
                    popup = Popup.None; expanded = true; Arrange(WidgetDpi); Activate(); view.Focus();
                    break;
                case "fold": popup = Popup.None; expanded = false; Arrange(WidgetDpi); break;
                case "restore": restore(); break;
                case "drag-start":
                    if (cmd.x>=0 && cmd.x<=ScreenLayout.EditorWidth+1 && cmd.y>=0 && cmd.y<=ScreenLayout.BallSize+1)
                    {
                        dragging = true; moved = false;
                        grip = new PointF((float)cmd.x,(float)cmd.y);
                    }
                    break;
                case "drag":
                    if (!dragging) break;
                    // Cursor.Position stays in physical screen coordinates even across displays.
                    var cursor = Cursor.Position;
                    var work = Screen.FromPoint(cursor).WorkingArea;
                    int left = cursor.X-(int)Math.Round(grip.X*WidgetDpi/96.0);
                    int top = cursor.Y-(int)Math.Round(grip.Y*WidgetDpi/96.0);
                    var at = new Point(left+Width/2,top+Height/2);
                    var next = ScreenLayout.Widget(work,WidgetDpi,at,expanded);
                    moved = true; anchor = ScreenLayout.Center(next);
                    Bounds = next;
                    break;
                case "drag-end":
                    if (dragging && moved) SaveAnchor();
                    dragging = moved = false;
                    break;
            }
        }
        private void SaveAnchor()
        {
            try { File.WriteAllText(positionFile,anchor.X+","+anchor.Y); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
        public void Fold()
        {
            dragging = moved = false;
            if (!expanded && popup==Popup.None) return;
            popup = Popup.None; expanded = false;
            Send("{\"type\":\"widget-fold\"}");
            Arrange(WidgetDpi);
        }
        private void Arrange(int dpi)
        {
            Rectangle work = Screen.FromPoint(anchor).WorkingArea;
            bool reverse = false;
            Rectangle card = Rectangle.Empty, orb = Rectangle.Empty;
            if (popup==Popup.Menu)
                Bounds = ScreenLayout.WidgetMenu(work,dpi,anchor,out reverse,out card,out orb);
            else if (popup==Popup.Jot)
                Bounds = ScreenLayout.HoverStrip(work,dpi,anchor,out reverse);
            else Bounds = ScreenLayout.Widget(work,dpi,anchor,expanded);
            if (!expanded && popup==Popup.None) anchor = ScreenLayout.Center(Bounds);
            using (var path = new GraphicsPath())
            {
                var r = ClientRectangle;
                if (popup==Popup.Menu)
                {
                    int d = Math.Min(ScreenLayout.Pixels(36,dpi),Math.Min(card.Width,card.Height));
                    path.AddArc(card.Left,card.Top,d,d,180,90);
                    path.AddArc(card.Right-d,card.Top,d,d,270,90);
                    path.AddArc(card.Right-d,card.Bottom-d,d,d,0,90);
                    path.AddArc(card.Left,card.Bottom-d,d,d,90,90);
                    path.CloseFigure();
                    path.AddEllipse(orb);
                    Send(json.Serialize(new {type="widget-menu",reverse,offset=orb.Top*96d/dpi}));
                }
                else if (popup==Popup.Jot)
                {
                    var button = ScreenLayout.HoverButton(r.Size,dpi,reverse);
                    int d = button.Height;
                    path.AddArc(button.Left,button.Top,d,d,90,180);
                    path.AddArc(button.Right-d,button.Top,d,d,270,180);
                    path.CloseFigure();
                    path.AddEllipse(reverse ? 0 : r.Width-r.Height,0,r.Height,r.Height);
                    Send(json.Serialize(new {type="widget-peek",reverse}));
                }
                else if (expanded)
                {
                    int d = Math.Max(1, Math.Min(ScreenLayout.Pixels(44,dpi),Math.Min(r.Width,r.Height)));
                    path.AddArc(0,0,d,d,180,90);
                    path.AddArc(r.Width-d,0,d,d,270,90);
                    path.AddArc(r.Width-d,r.Height-d,d,d,0,90);
                    path.AddArc(0,r.Height-d,d,d,90,90);
                    path.CloseFigure();
                }
                else path.AddEllipse(r);
                Region = new Region(path);
            }
        }
        private void QueueLayout()
        {
            if (layoutPending || !IsHandleCreated || IsDisposed || Disposing) return;
            layoutPending = true;
            BeginInvoke((Action)(() => {
                layoutPending = false;
                if (!IsDisposed) Arrange(WidgetDpi);
            }));
        }
        protected override void WndProc(ref Message m)
        {
            base.WndProc(ref m);
            if (m.Msg == 0x007E || m.Msg == 0x001A) QueueLayout(); // display or work area changed
        }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                if (expanded || popup!=Popup.None) Fold();
                else restore();
            }
            base.OnFormClosing(e);
        }
        protected override void Dispose(bool disposing)
        {
            if (disposing) { startup.Dispose(); }
            base.Dispose(disposing);
        }
    }
}
