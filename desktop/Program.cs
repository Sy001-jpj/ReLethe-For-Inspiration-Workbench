using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using ScreenLayout = ReLethe.Layout;

[assembly: System.Reflection.AssemblyTitle("ReLethe")]
[assembly: System.Reflection.AssemblyProduct("ReLethe For Inspiration Workbench")]
[assembly: System.Reflection.AssemblyCompany("ReLethe")]
[assembly: System.Reflection.AssemblyVersion("1.0.9.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.0.9.0")]

namespace ReLethe
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            bool first;
            using (var mutex = new System.Threading.Mutex(true, @"Local\ReLethe.Workbench.Desktop", out first))
            {
                if (!first)
                {
                    MessageBox.Show("ReLethe is already running. Please use its taskbar icon.\n洄川已打开，请从任务栏切回应用。", "ReLethe");
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                try { Application.Run(new Workbench()); }
                catch (Exception error) { StartupError(error); }
            }
        }
        public static void StartupError(Exception ex)
        {
            MessageBox.Show("ReLethe could not start. Extract the entire ZIP and check the Microsoft Edge WebView2 Runtime.\n"
              + "请先完整解压，检查是否已安装 Microsoft Edge WebView2 运行时。\n\n" + ex.GetBaseException().Message,
              "ReLethe",MessageBoxButtons.OK,MessageBoxIcon.Error);
        }
    }

    internal sealed class Workbench : Form
    {
        private const string StartPage = "https://relethe.example/index.html";
        private readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ReLethe");
        private readonly string site = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"dist");
        private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
        private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 8192, RecursionLimit = 4 };
        private ReplyWindow pop;
        private Image logo;
        private bool maximized;

        public Workbench()
        {
            Directory.CreateDirectory(data);
            Text = "ReLethe For Inspiration Workbench";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            Controls.Add(view);
            Load += (s,e) => Place(true);
            Shown += (s,e) => StartWebView();
            Resize += (s,e) => { if(WindowState != FormWindowState.Minimized) maximized = WindowState == FormWindowState.Maximized; };
            DpiChanged += (s,e) => MinimumSize = ScreenLayout.Minimum(Screen.FromRectangle(e.SuggestedRectangle).WorkingArea,e.DeviceDpiNew);
        }
        private Rectangle CurrentBounds => WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        private string WindowFile => Path.Combine(data, "window.txt");
        private void Place(bool restore)
        {
            Rectangle? saved = null;
            bool full = false;
            var screen = restore ? Screen.FromPoint(Cursor.Position) : Screen.FromRectangle(CurrentBounds);
            if (restore && File.Exists(WindowFile))
            {
                try
                {
                    var n = Array.ConvertAll(File.ReadAllText(WindowFile).Trim().Split(','), int.Parse);
                    if (n.Length == 5 && n[2] > 0 && n[3] > 0)
                    {
                        var previous = new Rectangle(n[0], n[1], n[2], n[3]);
                        var previousScreen = Screen.FromRectangle(previous);
                        if (previousScreen.WorkingArea.IntersectsWith(previous)) { saved = previous; screen = previousScreen; }
                        full = n[4] == 1;
                    }
                }
                catch (Exception) { /* A missing or invalid preference uses the centered default. */ }
            }
            WindowState = FormWindowState.Normal;
            MinimumSize = ScreenLayout.Minimum(screen.WorkingArea, DeviceDpi);
            Bounds = ScreenLayout.Window(screen.WorkingArea, DeviceDpi, saved);
            if (full) WindowState = FormWindowState.Maximized;
        }
        private async void StartWebView()
        {
            try
            {
                if (!File.Exists(Path.Combine(site, "index.html"))) throw new FileNotFoundException("Missing dist/index.html");
                logo = Image.FromFile(Path.Combine(site,"relethe-icon.png"));
                var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"WebView2"));
                if (IsDisposed) return;
                await view.EnsureCoreWebView2Async(env);
                if (IsDisposed) return;
                var web = view.CoreWebView2;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.IsWebMessageEnabled = true;
                web.Settings.IsPasswordAutosaveEnabled = false;
                web.Settings.IsGeneralAutofillEnabled = false;
                web.SetVirtualHostNameToFolderMapping("relethe.example", site, CoreWebView2HostResourceAccessKind.Deny);
                web.NavigationStarting += (s,e) => {
                    if (!ScreenLayout.IsHome(e.Uri)) { e.Cancel = true; return; }
                    CloseAlert();
                };
                web.NewWindowRequested += (s,e) => {
                    e.Handled = true;
                    if (!e.IsUserInitiated || !ScreenLayout.AllowedLink(e.Uri)) return;
                    try { Process.Start(new ProcessStartInfo(new Uri(e.Uri).AbsoluteUri) { UseShellExecute = true }); }
                    catch { MessageBox.Show(this,"Could not open this link in your browser.","ReLethe"); }
                };
                web.DocumentTitleChanged += (s,e) => { if (ScreenLayout.IsHome(web.Source)) Text = web.DocumentTitle; };
                web.WebMessageReceived += OnMessage;
                web.DownloadStarting += SaveMarkdown;
                web.NavigationCompleted += (s,e) => {
                    if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                        MessageBox.Show(this,"Could not open the local workspace. Check the dist folder.\n请检查解压后的 dist 文件夹。","ReLethe");
                };
                web.Navigate(StartPage);
            }
            catch (Exception ex)
            {
                if (!IsDisposed) { Program.StartupError(ex); Close(); }
            }
        }

        // If this WebView2 build falls back to a regular download, still give Markdown a Save As dialog.
        private void SaveMarkdown(object sender, CoreWebView2DownloadStartingEventArgs e)
        {
            if (!ScreenLayout.IsHome(view.CoreWebView2.Source) ||
                !e.ResultFilePath.EndsWith(".md",StringComparison.OrdinalIgnoreCase)) return;
            var guard = e.GetDeferral();
            BeginInvoke((Action)(() => {
                try
                {
                    using (var save = new SaveFileDialog {
                        FileName = Path.GetFileName(e.ResultFilePath), Filter = "Markdown (*.md)|*.md",
                        DefaultExt = "md", AddExtension = true, OverwritePrompt = true, RestoreDirectory = true })
                    {
                        if (save.ShowDialog(this) == DialogResult.OK &&
                            save.FileName.EndsWith(".md",StringComparison.OrdinalIgnoreCase)) e.ResultFilePath = save.FileName;
                        else e.Cancel = true;
                    }
                }
                catch { e.Cancel = true; }
                finally { guard.Complete(); }
            }));
        }

        private void CloseAlert()
        {
            var old = pop; pop = null;
            if (old != null && !old.IsDisposed) old.Close();
        }
        private void Respond(string action, string id)
        {
            if (IsDisposed || Disposing || !ScreenLayout.IsHome(view.CoreWebView2.Source)) return;
            if (action == "details" || action == "settings")
            {
                if (WindowState == FormWindowState.Minimized)
                    WindowState = maximized ? FormWindowState.Maximized : FormWindowState.Normal;
                Activate(); BringToFront(); view.Focus();
            }
            view.CoreWebView2.PostWebMessageAsString(action + ":" + id);
        }

        private void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!ScreenLayout.IsHome(e.Source) || !ScreenLayout.IsHome(view.CoreWebView2.Source)) return;
            Reply req;
            try { req = json.Deserialize<Reply>(e.TryGetWebMessageAsString()); }
            catch { return; }
            if (req == null) return;
            if (req.type == "reset") { Place(false); return; }
            if (!ScreenLayout.IsReplyId(req.id)) return;
            if (req.type == "hide") { if (pop?.ReplyId == req.id) CloseAlert(); return; }
            if (req.type != "show") return;
            try
            {
                CloseAlert();
                var screen = Screen.FromRectangle(CurrentBounds);
                pop = new ReplyWindow(req, logo, screen, DeviceDpi, action => {
                    pop = null;
                    Respond(action,req.id);
                });
                pop.Show();
            }
            catch { CloseAlert(); Respond("fallback", req.id); }
        }
        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            CloseAlert();
            var r = CurrentBounds;
            try { File.WriteAllText(WindowFile, string.Join(",", r.X, r.Y, r.Width, r.Height, maximized ? 1 : 0)); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            logo?.Dispose();
            base.OnFormClosed(e);
        }
    }
}
