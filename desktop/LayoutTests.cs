using System;
using System.Drawing;
using System.IO;
using ReLethe;

internal static class LayoutTests
{
    static void Check(bool ok, string message)
    {
        if (!ok) throw new Exception(message);
    }
    static void VerifySavedSize()
    {
        string file = Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".txt");
        try
        {
            bool saved;
            int probes=0;
            Func<StartupSize> initial = () => { probes++; return StartupSize.Capture(1951,1234,144); };
            var first=StartupSize.LoadOrCreate(file,initial,out saved);
            Check(saved && first.FromCodex && probes==1,"first run samples Codex once");
            var next=StartupSize.LoadOrCreate(file,() => { probes++; return StartupSize.Capture(950,670,96); },out saved);
            Check(saved && probes==1 && next.At(144)==new Size(1951,1234),"ignore later changes in Codex");
            Check(next.At(96)==new Size(1301,823),"adapt from saved DPI without losing the original pixels");
            var small=new Rectangle(-1300,25,1100,690);
            Check(Layout.Window(small,144,next.At(144))==small,"fit a smaller display");
            Check(StartupSize.LoadOrCreate(file,initial,out saved).At(144)==first.At(144) && probes==1,
                "display constraints never rewrite the preference");
            Check(StartupSize.Capture(1360,850,96).TrySave(file),"explicit match");
            Check(StartupSize.LoadOrCreate(file,initial,out saved).At(96)==new Size(1360,850) && probes==1,"persist match");
            File.WriteAllText(file,"invalid");
            Check(!StartupSize.LoadOrCreate(file,()=>null,out saved).FromCodex && saved,"missing Codex uses fixed fallback");
            Check(StartupSize.LoadOrCreate(file,initial,out saved).At(96)==new Size(1280,800) && probes==1,
                "later launches keep the original fallback until manual match");
            Check(StartupSize.Capture(256,140,96)==null && StartupSize.Capture(3000,2200,0)==null,
                "ignore tool windows and invalid scales");
            Check(!first.TrySave(Path.Combine(file,"unwritable.txt")),"a failed update is reported");
            Check(StartupSize.LoadOrCreate(file,initial,out saved).At(96)==new Size(1280,800),"preserve size on failure");
        }
        finally { if(File.Exists(file)) File.Delete(file); }
    }
    static void VerifyStorage()
    {
        string dir=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            string local=Path.Combine(dir,"Local"), dest=Path.Combine(dir,"ReLetheData");
            Action<string> create=p=>Directory.CreateDirectory(p);
            var web=Path.Combine(local,"WebView2","Default");
            create(web);
            File.WriteAllText(Path.Combine(web,"notes"),"想法");
            var store=new DeskStorage(local,dest,"alice",create);
            Check(store.Root==dest && File.ReadAllText(Path.Combine(dest,"WebView2","Default","notes"))=="想法"
                  && File.Exists(Path.Combine(web,"notes")),"cold copy and preserve the old profile");
            Check(new DeskStorage(local,null,"alice",create).Root==dest,"persist location");
            var vault=new VaultFiles(dest);
            string name=null;
            for (int i=1;i<=9;i++)
            {
                name="auto-2026-12-0"+i+".json";
                vault.Begin(name); vault.Append(name,"test"+i); vault.Commit(name);
            }
            Check(vault.Entries().Length==7,"seven daily snapshots");
            vault.Begin(name); vault.Append(name,"same day"); vault.Commit(name);
            Check(vault.Entries().Length==7,"same day only replaces one file");
            vault.Begin(name); vault.Append(name,"interrupted"); vault.Cancel();
            bool more;
            Check(vault.Read(name,true,out more)=="same day" && !more,"aborted write preserves last snapshot");
            vault.Begin(name); vault.Append(name,new string('x',65534)+"🚢"); vault.Append(name,"中文"); vault.Commit(name);
            Check(vault.Read(name,true,out more).EndsWith("🚢") && more && vault.Read(name,false,out more)=="中文" && !more,"unicode stream");
            for (int i=1;i<=4;i++)
            {
                var before="before-170000000000"+i+"-"+Guid.NewGuid().ToString("N")+".json";
                vault.Begin(before); vault.Append(before,"copy"); vault.Commit(before);
            }
            Check(vault.Entries().Length==10,"separate before-restore rotation");
            bool blocked=false;
            try { vault.Begin("../auto-2026-12-01.json"); } catch (InvalidDataException) { blocked=true; }
            Check(blocked,"path guard");
            string next=Path.Combine(dir,"next");
            create(next);
            next=Path.Combine(next,"ReLetheData");
            store.Schedule(next); store.Unschedule();
            Check(store.Pending=="","cancel a scheduled migration");
            store.Schedule(next);
            var failed=new DeskStorage(local,null,"alice",p=>{throw new IOException();});
            Check(failed.Root==dest && failed.Warning!=null,"failed copy retains origin");
            var changed=new DeskStorage(local,null,"alice",create);
            Check(changed.Root==next && new VaultFiles(next).Entries().Length==10 && Directory.Exists(dest),"switch with backups");
            var alt=Path.Combine(dir,"Alt");
            Check(new DeskStorage(alt,dest,"bob",create).Root==alt,"no profile collision");
            Directory.Move(next,next+"-offline");
            blocked=false;
            try { new DeskStorage(local,null,"alice",create); } catch (IOException) { blocked=true; }
            Check(blocked,"offline pinned disk never silently opens blank");
            Console.WriteLine("Storage migration, isolation, rollback and retention OK");
        }
        finally { if (Directory.Exists(dir)) Directory.Delete(dir,true); }
    }

    public static void Main()
    {
        var full = new Rectangle(0,0,1920,1040);
        Check(Layout.Window(full,96) == new Rectangle(320,120,1280,800),"centered default when Codex is unavailable");
        Check(Layout.Window(full,96,new Size(1230,816)) == new Rectangle(345,112,1230,816),"match normal Codex bounds");
        Check(Layout.MatchDpi(new Size(1800,1200),144,96)==new Size(1200,800),"mixed monitor scale");
        Check(Layout.MatchDpi(new Size(1200,800),96,120)==new Size(1500,1000),"scale up once");
        Check(Layout.MatchDpi(new Size(1401,857),144,144)==new Size(1401,857),"same display, exact size");
        Check(Layout.Window(full,96,new Size(860,570)).Size==new Size(860,570),"match a compact Codex window");
        Check(Layout.Minimum(full,96,new Size(860,570))==new Size(860,570),"minimum respects saved size");
        Check(Layout.Window(full,96,new Size(40,20)).Size==new Size(480,320),"safe limit");
        VerifySavedSize(); VerifyStorage();
        var session = new WidgetSession();
        Check(!session.ShouldShow(true),"minimize while disabled");
        session.Configure("armed");
        Check(!session.ShouldShow(false),"enabling never shows a floating window");
        Check(session.ShouldShow(true),"both minimize routes can reveal the widget");
        Check(!session.ShouldShow(false) && session.Enabled,"returning hides the widget without disabling it");
        session.HideUntilRestored();
        session.Configure("updated");
        Check(!session.ShouldShow(true) && session.Enabled, "hide survives configuration updates while minimized");
        session.Restored();
        Check(!session.ShouldShow(false) && session.ShouldShow(true),"minimize again after restoring");
        foreach(string action in new[]{"restart","settings","hide","exit"})
            Check(WidgetSession.IsCommand(action), "valid menu item");
        Check(!WidgetSession.IsCommand("other") && !WidgetSession.IsCommand(null),"allow only the four menu items");
        session.Disable();
        Check(!session.ShouldShow(true),"turning off disarms minimize");
        Check(Layout.WidgetDpi(96,2,new Size(56,56),28,28)==192,"WebView2 at 200%, WinForms reports 96");
        Check(Layout.WidgetDpi(96,1,new Size(56,56),28,28)==192,"physical to CSS conversion at 2x");
        Check(Layout.WidgetDpi(192,2,new Size(112,112),56,56)==192,"do not double an already scaled window");
        Check(Layout.WidgetDpi(144,0,Size.Empty,0,0)==144,"invalid browser scale falls back to display");
        Check(Layout.WidgetDpi(96,1.75,Size.Empty,0,0)==168,"move between monitors");
        bool flip;
        var towardLeft=Layout.HoverStrip(full,96,new Point(380,244),out flip);
        Check(!flip && towardLeft.Right==408 && towardLeft.Size==new Size(308,56),"button stays on left");
        Check(Layout.HoverButton(towardLeft.Size,96,flip)==new Rectangle(0,0,240,56),"center button");
        var highDpi = Layout.WidgetDpi(96,2,new Size(56,56),28,28);
        var desk2 = new Rectangle(0,0,2560,1400);
        var strip2 = Layout.HoverStrip(desk2,highDpi,Layout.Center(desk2),out flip);
        Check(Layout.HoverButton(strip2.Size,highDpi,flip).Size==new Size(480,112),"2x complete action");
        Check(Layout.Widget(desk2,highDpi,Layout.Center(desk2),true).Size==new Size(896,640),"2x full editor");
        int count = 0;
        foreach (var area in new [] {
            full, new Rectangle(0,0,1366,728),new Rectangle(0,48,1920,1032),
            new Rectangle(-1920,-200,1872,1080),new Rectangle(56,0,1224,720),
            new Rectangle(1920,-1080,2560,1400),new Rectangle(0,0,800,540) })
            foreach (var dpi in new [] {96,120,144,168,192,240,288})
            {
                var popup=Layout.Alert(area,dpi);
                Check(area.Contains(popup),"outside desktop work area");
                int margin = Math.Min(Layout.Pixels(18,dpi),Math.Min(area.Width,area.Height)/12);
                Check(popup.Left-area.Left == margin,"left margin");
                Check(area.Bottom-popup.Bottom == margin,"bottom margin");
                Check(area.Contains(Layout.Window(area,dpi)),"default window");
                Check(area.Contains(Layout.Window(area,dpi,new Size(7000,2000))),"display disconnected");
                foreach (var pt in new[] { Layout.Center(area), area.Location, new Point(area.Right,area.Bottom),
                    new Point(area.Right,area.Top), new Point(area.Left,area.Bottom), new Point(-9999,9900) })
                {
                    Rectangle ball = Layout.Widget(area,dpi,pt,false), panel = Layout.Widget(area,dpi,pt,true);
                    bool reverse;
                    Rectangle card,orb;
                    bool flipMenu;
                    var menu=Layout.WidgetMenu(area,dpi,pt,out flipMenu,out card,out orb);
                    var client=new Rectangle(Point.Empty,menu.Size);
                    Check(area.Contains(menu) && client.Contains(card) && client.Contains(orb),"menu stays on screen");
                    Check(!card.IntersectsWith(orb) && orb.Size==ball.Size,"distinct hit regions for menu and ball");
                    Check(orb.Top+menu.Top==ball.Top,"no vertical jump");
                    if(area.Width>=Layout.Pixels(432,dpi))
                        Check(orb.Left+menu.Left==ball.Left,"no horizontal jump");
                    Check(card.Width>=Layout.Pixels(128,dpi) && card.Height>=Layout.Pixels(180,dpi),"readable menu");
                    Rectangle strip = Layout.HoverStrip(area,dpi,pt,out reverse);
                    Check(area.Contains(strip) && strip.Height == ball.Height,"hover strip stays on screen");
                    Rectangle button = Layout.HoverButton(strip.Size,dpi,reverse);
                    Check(new Rectangle(Point.Empty,strip.Size).Contains(button),"visible capture button");
                    Check(button.Height==Layout.Pixels(56,dpi),"button DPI");
                    Check(button.Width>=Layout.Pixels(172,dpi) && button.Width<=Layout.Pixels(240,dpi),"button fits label");
                    if (area.Width>=Layout.Pixels(576,dpi))
                        Check(button.Width==Layout.Pixels(240,dpi),"full action width");
                    int room = ball.Left-area.Left;
                    if (room>=Layout.Pixels(252,dpi)) Check(!reverse,"prefer left");
                    if (area.Width >= Layout.Pixels(440,dpi))
                        Check((reverse ? strip.Left : strip.Right-ball.Width)==ball.Left,"stationary boat");
                    Check(area.Contains(ball) && area.Contains(panel),"widget stays on screen");
                    Check(ball.Width==ball.Height && ball.Width==Layout.Pixels(56,dpi),"round DPI-scaled ball");
                    Check(panel.Width==Math.Min(area.Width,Layout.Pixels(448,dpi)),"panel width");
                    Check(panel.Height==Math.Min(area.Height,Layout.Pixels(320,dpi)),"panel height");
                    Check(ball==Layout.Widget(area,dpi,Layout.Center(ball),false),"stable after clamping");
                }
                count++;
            }
        Check(Layout.IsWidget("https://relethe.example/widget.html?v=1.0.1") &&
            !Layout.IsHome("https://relethe.example/widget.html") &&
            !Layout.IsWidget("https://relethe.example/index.html"),"separate bridges");
        Check(Layout.IsHome("https://relethe.example/index.html?relethe_update=1.0.1"),"home");
        foreach (string bad in new[]{"http://relethe.example/index.html","https://relethe.example/ui-preview.html",
            "https://relethe.example.attacker.test/index.html","https://relethe.example:85/index.html","https://relethe.example@other.test/index.html"})
            Check(!Layout.IsHome(bad) && !Layout.IsWidget(bad.Replace("index.html","widget.html")),"reject non-local sender");
        Check(!Layout.AllowedLink("file:///C:/demo.txt") && !Layout.AllowedLink("javascript:void(0)") &&
            Layout.AllowedLink("https://github.com/Sy001-jpj/ReLethe-Full-code"),"external link policy");
        Check(Layout.IsReplyId("preview") && Layout.IsReplyId(Guid.NewGuid().ToString()) &&
            !Layout.IsReplyId(null) && !Layout.IsReplyId("dismiss:a"),"reply identifiers");
        Console.WriteLine("Passed: {0} display/scale combinations, saved startup size, Codex sizing, minimize lifecycle, context menu, WebView scale, widget, URL and reply routing", count);
    }
}
