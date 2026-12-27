using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using ScreenLayout = ReLethe.Layout;

[assembly: System.Reflection.AssemblyTitle("ReLethe")]
[assembly: System.Reflection.AssemblyProduct("ReLethe For Inspiration Workbench")]
[assembly: System.Reflection.AssemblyCompany("ReLethe")]
[assembly: System.Reflection.AssemblyVersion("1.0.1.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.0.1.0")]

namespace ReLethe
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr context);

        // Apply PMv2 before creating any handles, including WebView2's parent.
        // On older systems, or when the process was already configured, keep
        // the Windows Forms policy from ReLethe.exe.config.
        private static void EnableMonitorDpi()
        {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
            catch (EntryPointNotFoundException) { }
        }

        [STAThread]
        private static void Main()
        {
            EnableMonitorDpi();
            bool first, restart = false;
            using (var mutex = new System.Threading.Mutex(true, @"Local\ReLethe.Workbench.Desktop", out first))
            {
                if (!first)
                {
                    MessageBox.Show("ReLethe is already running. Please use its taskbar icon.\n洄川已打开，请从任务栏切回应用。", "ReLethe");
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                try
                {
                    using (var desk = new Workbench())
                    {
                        Application.Run(desk);
                        restart = desk.RestartRequested;
                    }
                }
                catch (Exception error) { StartupError(error); }
                finally { mutex.ReleaseMutex(); }
            }
            // The old windows and the single-instance lock must be gone before relaunch.
            if (restart)
            {
                try
                {
                    using (Process.Start(new ProcessStartInfo(Application.ExecutablePath) {
                        UseShellExecute=false,WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory
                    })) { }
                }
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
        private readonly string data;
        private readonly DeskStorage storage;
        private readonly VaultFiles vault;
        private static bool FixedDisk(string path)
        {
            try
            {
                var drive=new DriveInfo(Path.GetPathRoot(path));
                return drive.DriveType==DriveType.Fixed && drive.IsReady && drive.DriveFormat=="NTFS";
            }
            catch { return false; }
        }
        private static void PrivateFolder(string path)
        {
            if (!FixedDisk(path)) throw new IOException("请选择本机 NTFS 固定磁盘。Choose a local NTFS drive.");
            var acl=new DirectorySecurity();
            acl.SetAccessRuleProtection(true,false);
            acl.AddAccessRule(new FileSystemAccessRule(WindowsIdentity.GetCurrent().User,FileSystemRights.FullControl,
                InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
            Directory.CreateDirectory(path,acl);
        }
        private readonly string site = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"dist");
        private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
        private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 1024*1024, RecursionLimit = 5 };
        private CoreWebView2Environment environment;
        private WidgetWindow widget;
        private readonly WidgetSession floating = new WidgetSession();
        private bool visibilityPending;
        public bool RestartRequested { get; private set; }
        private ReplyWindow pop;
        private Image logo;
        private bool maximized;
        private StartupSize fixedSize;
        private bool sizeSaved;
        private string LaunchFile => Path.Combine(data,"launch-size.txt");

        public Workbench()
        {
            var local=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ReLethe");
            storage=new DeskStorage(local,FixedDisk(@"D:\") ? @"D:\ReLetheData" : null,
                WindowsIdentity.GetCurrent().User.Value,PrivateFolder);
            data=storage.Root;
            vault=new VaultFiles(data);
            if (storage.Warning!=null)
                MessageBox.Show(storage.Warning+"\n"+data,"ReLethe",MessageBoxButtons.OK,MessageBoxIcon.Information);
            Text = "ReLethe For Inspiration Workbench";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            Controls.Add(view);
            Load += (s,e) => Place(true);
            Shown += (s,e) => StartWebView();
            Resize += (s,e) => {
                if (WindowState != FormWindowState.Minimized)
                {
                    floating.Restored();
                    maximized = WindowState == FormWindowState.Maximized;
                }
                QueueWidgetVisibility();
            };
            DpiChanged += (s,e) => {
                MinimumSize = ScreenLayout.Minimum(Screen.FromRectangle(e.SuggestedRectangle).WorkingArea,e.DeviceDpiNew,fixedSize?.At(e.DeviceDpiNew));
                // The WebView handles monitor scaling. Resize its physical viewport once WinForms has moved.
                BeginInvoke((Action)(() => { if (!IsDisposed) { PerformLayout(); view.Invalidate(); } }));
            };
        }
        private Rectangle CurrentBounds => WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        private void Place(bool startup)
        {
            var screen = startup ? Screen.FromPoint(Cursor.Position) : Screen.FromRectangle(CurrentBounds);
            WindowState = FormWindowState.Normal;
            // Establish the target monitor before reading DeviceDpi on mixed-DPI desktops.
            if (Screen.FromHandle(Handle).DeviceName != screen.DeviceName)
                Bounds = ScreenLayout.Window(screen.WorkingArea,DeviceDpi);
            if (fixedSize==null)
                fixedSize = StartupSize.LoadOrCreate(LaunchFile,() => CodexSize.On(screen),out sizeSaved);
            int dpi = CodexSize.WindowDpi(Handle,DeviceDpi);
            var preferred = fixedSize.At(dpi);
            MinimumSize = ScreenLayout.Minimum(screen.WorkingArea,dpi,preferred);
            Bounds = ScreenLayout.Window(screen.WorkingArea,dpi,preferred);
        }
        private void ReportSize(string result)
        {
            if (fixedSize==null) return;
            var logical = fixedSize.At(96);
            PostToDesk(new {type="startup-size",width=logical.Width,height=logical.Height,
                            matched=fixedSize.FromCodex,saved=sizeSaved,result});
        }
        private void MatchCodex()
        {
            var sample = CodexSize.On(Screen.FromRectangle(CurrentBounds));
            if (sample==null) { ReportSize("missing"); return; }
            if (!sample.TrySave(LaunchFile)) { ReportSize("write-error"); return; }
            fixedSize = sample;
            sizeSaved = true;
            Place(false);
            ReportSize("matched");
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
                environment = env;
                var web = view.CoreWebView2;
                view.ZoomFactor = 1.0;
                await web.AddScriptToExecuteOnDocumentCreatedAsync(
                    "if(window===window.top&&location.origin==='https://relethe.example'&&location.pathname==='/index.html') {window.reletheWidgetHost=true;window.reletheBackupHost=true;}");
                if (IsDisposed) return;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.IsWebMessageEnabled = true;
                web.Settings.IsPasswordAutosaveEnabled = false;
                web.Settings.IsGeneralAutofillEnabled = false;
                web.SetVirtualHostNameToFolderMapping("relethe.example", site, CoreWebView2HostResourceAccessKind.Deny);
                web.NavigationStarting += (s,e) => {
                    if (!ScreenLayout.IsHome(e.Uri)) { e.Cancel = true; return; }
                    vault.Cancel(); CloseAlert(); CloseWidget();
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
                    if (e.IsSuccess) ReportSize("initial");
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
        private void RestoreDesk()
        {
            if (WindowState == FormWindowState.Minimized)
                WindowState = maximized ? FormWindowState.Maximized : FormWindowState.Normal;
            QueueWidgetVisibility();
            Activate(); BringToFront(); view.Focus();
        }
        private void CloseWidget()
        {
            floating.Disable();
            var old = widget; widget = null;
            old?.Dispose();
        }
        private void PostToDesk(object message)
        {
            if (IsDisposed || Disposing) return;
            try
            {
                var web = view.CoreWebView2;
                if (web != null && ScreenLayout.IsHome(web.Source))
                    web.PostWebMessageAsJson(json.Serialize(message));
            }
            catch (InvalidOperationException) { /* The desk is closing or navigating. */ }
        }
        // Coalesce native title-bar, taskbar, shortcut and settings transitions.
        // Defer Show/Hide until after WM_SIZE and the WebView message callback.
        private void QueueWidgetVisibility()
        {
            if (visibilityPending || !IsHandleCreated || IsDisposed || Disposing || !floating.Enabled) return;
            visibilityPending = true;
            BeginInvoke((Action)(() => {
                visibilityPending = false;
                if (IsDisposed || Disposing) return;
                UpdateWidgetVisibility();
            }));
        }
        private void UpdateWidgetVisibility()
        {
            if (!floating.ShouldShow(WindowState==FormWindowState.Minimized))
            {
                if (widget != null && !widget.IsDisposed && widget.Visible)
                {
                    widget.Hide();
                    widget.Fold();
                }
                return;
            }
            try
            {
                if (widget == null || widget.IsDisposed)
                {
                    if (!File.Exists(Path.Combine(site,"widget.html"))) throw new FileNotFoundException();
                    widget = new WidgetWindow(environment,site,data,Screen.FromRectangle(CurrentBounds),
                        DeviceDpi,floating.Config,PostToDesk,RestoreDesk,WidgetFailed,WidgetCommand);
                }
                if (!widget.Visible) widget.Show();
            }
            catch (Exception) { WidgetFailed(); }
        }
        private void WidgetCommand(string action)
        {
            if (IsDisposed || Disposing || !floating.ShouldShow(WindowState==FormWindowState.Minimized)) return;
            switch (action)
            {
                case "settings":
                    RestoreDesk();
                    PostToDesk(new {type="widget-settings"});
                    break;
                case "hide":
                    floating.HideUntilRestored();
                    UpdateWidgetVisibility();
                    break;
                case "restart":
                case "exit":
                    RestartRequested = action=="restart";
                    Close();
                    break;
            }
        }
        private void WidgetFailed()
        {
            if (IsDisposed || Disposing) return;
            CloseWidget();
            RestoreDesk();
            PostToDesk(new {type="widget-failed"});
        }
        private void ConfigureWidget(string config)
        {
            floating.Configure(config);
            if (widget!=null && !widget.IsDisposed) widget.Configure(config);
            QueueWidgetVisibility();
        }
        private void Respond(string action, string id)
        {
            if (IsDisposed || Disposing || !ScreenLayout.IsHome(view.CoreWebView2.Source)) return;
            if (action == "details" || action == "settings") RestoreDesk();
            view.CoreWebView2.PostWebMessageAsString(action + ":" + id);
        }

        // Only the top-level workbench can reach this handler. Paths never come
        // from web content. Individual chunks fit the existing message limit.
        private void VaultMessage(Reply req)
        {
            if (String.IsNullOrEmpty(req.id) || req.id.Length>80) return;
            try
            {
                bool more=false;
                string chunk=null;
                object items=null;
                switch (req.name)
                {
                    case "list": items=vault.List(); break;
                    case "unschedule": storage.Unschedule(); break;
                    case "open": case "history":
                        string folder=req.name=="open" ? data : vault.Folder();
                        Process.Start("explorer.exe","\""+folder+"\"");
                        break;
                    case "choose":
                        using (var choose=new FolderBrowserDialog {
                            Description="选择父目录，下一次启动时将数据复制到新的 ReLetheData 子目录，原目录保留。\nChoose a parent for a new ReLetheData folder. Restart to copy."
                        })
                        {
                            if (choose.ShowDialog(this)==DialogResult.OK)
                            {
                                if (!FixedDisk(choose.SelectedPath)) throw new IOException("请使用本机 NTFS 固定磁盘。Choose a local NTFS drive.");
                                var target=Path.Combine(choose.SelectedPath,"ReLetheData");
                                if (MessageBox.Show(this,"重启后复制工作台和备份到此目录？\nCopy your workspace and backups on restart?\n\n"+target,
                                        "ReLethe",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)==DialogResult.OK)
                                    storage.Schedule(target);
                            }
                        }
                        break;
                    case "begin": vault.Begin(req.status); break;
                    case "append": vault.Append(req.status,req.detail); break;
                    case "commit": vault.Commit(req.status); break;
                    case "read": case "next": chunk=vault.Read(req.status,req.name=="read",out more); break;
                    case "cancel": vault.Cancel(); break;
                    default: return;
                }
                PostToDesk(new {type="vault",id=req.id,ok=true,items,chunk,more,root=data,pending=storage.Pending});
            }
            catch (Exception ex)
            {
                vault.Cancel();
                PostToDesk(new {type="vault",id=req.id,ok=false,root=data,message=ex.Message});
            }
        }

        private void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!ScreenLayout.IsHome(e.Source) || !ScreenLayout.IsHome(view.CoreWebView2.Source)) return;
            Reply req;
            string raw;
            try { raw = e.TryGetWebMessageAsString(); req = json.Deserialize<Reply>(raw); }
            catch { return; }
            if (req == null) return;
            if (req.type == "vault")
            {
                if (req.name=="choose")
                    BeginInvoke((Action)(() => {
                        if (!IsDisposed && ScreenLayout.IsHome(view.CoreWebView2.Source)) VaultMessage(req);
                    }));
                else VaultMessage(req);
                return;
            }
            if (req.type == "widget-config") { ConfigureWidget(raw); return; }
            if (req.type == "widget-off") { CloseWidget(); return; }
            if (req.type == "widget-result") { widget?.Send(raw); return; }
            if (req.type == "widget-minimize")
            {
                if (!floating.Enabled) return;
                WindowState = FormWindowState.Minimized;
                QueueWidgetVisibility();
                return;
            }
            if (req.type == "match-codex") { MatchCodex(); return; }
            if (req.type == "reset") { view.ZoomFactor = 1.0; Place(false); return; }
            if (req.type == "shortcut") { MakeShortcut(); return; }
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
        // Creates one desktop shortcut to this executable. Existing shortcuts are left untouched
        // so a shortcut the user renamed, moved or deleted is never forced back.
        private void MakeShortcut()
        {
            var file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "ReLethe.lnk");
            if (File.Exists(file)) { ShortcutResult("shortcut:exists"); return; }
            try
            {
                var link = (IShellLinkW)new ShellLink();
                link.SetPath(Application.ExecutablePath);
                link.SetWorkingDirectory(AppDomain.CurrentDomain.BaseDirectory);
                link.SetArguments(string.Empty);
                link.SetDescription("ReLethe For Inspiration Workbench");
                link.SetIconLocation(Application.ExecutablePath, 0);
                ((IPersistFile)link).Save(file, true);
                ShortcutResult(File.Exists(file) ? "shortcut:ok" : "shortcut:fail");
            }
            catch { ShortcutResult("shortcut:fail"); }
        }
        private void ShortcutResult(string result)
        {
            try { view.CoreWebView2?.PostWebMessageAsString(result); }
            catch { }
        }
        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            vault.Cancel(); CloseAlert(); CloseWidget();
            logo?.Dispose();
            base.OnFormClosed(e);
        }
    }

    // build.py compiles with the raw csc and no tlbimp, so the shell link COM pieces are declared here.
    [ComImport, Guid("00021401-0000-0000-C000-000000000046"), ClassInterface(ClassInterfaceType.None)]
    internal class ShellLink { }

    [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IShellLinkW
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszFile, int cch, IntPtr pfd, uint fFlags);
        IntPtr GetIDList();
        void SetIDList(IntPtr pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszName, int cch);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string pszName);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszDir, int cch);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string pszDir);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszArgs, int cch);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string pszArgs);
        void GetHotkey(out short pwHotkey);
        void SetHotkey(short wHotkey);
        void GetShowCmd(out int piShowCmd);
        void SetShowCmd(int iShowCmd);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder pszIconPath, int cch, out int piIcon);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string pszIconPath, int iIcon);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pszPathRel, uint dwReserved);
        void Resolve(IntPtr hwnd, uint fFlags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string pszFile);
    }

    [ComImport, Guid("0000010b-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPersistFile
    {
        void GetClassID(out Guid pClassID);
        [PreserveSig] int IsDirty();
        void Load([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, uint dwMode);
        void Save([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, [MarshalAs(UnmanagedType.Bool)] bool fRemember);
        void SaveCompleted([MarshalAs(UnmanagedType.LPWStr)] string pszFileName);
        void GetCurFile([MarshalAs(UnmanagedType.LPWStr)] out string ppszFileName);
    }
}
