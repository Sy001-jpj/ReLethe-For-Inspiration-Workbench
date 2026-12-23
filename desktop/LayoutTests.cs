using System;
using System.Drawing;
using ReLethe;

internal static class LayoutTests
{
    static void Check(bool ok, string message)
    {
        if (!ok) throw new Exception(message);
    }
    public static void Main()
    {
        var full = new Rectangle(0,0,1920,1040);
        Check(Layout.Window(full,96) == new Rectangle(320,110,1280,820),"initial size and centering");
        var restored = new Rectangle(16,70,1136,792);
        Check(Layout.Window(full,96,restored)==restored,"restore on restart");
        int count = 0;
        foreach (var area in new [] {
            full, new Rectangle(0,0,1366,728),new Rectangle(0,48,1920,1032),
            new Rectangle(-1920,-200,1872,1080),new Rectangle(56,0,1224,720),
            new Rectangle(1920,-1080,2560,1400),new Rectangle(0,0,800,540) })
            foreach (var dpi in new [] {96,120,144,192})
            {
                var popup=Layout.Alert(area,dpi);
                Check(area.Contains(popup),"outside desktop work area");
                Check(popup.Left-area.Left == Layout.Pixels(18,dpi),"left margin");
                Check(area.Bottom-popup.Bottom == Layout.Pixels(18,dpi),"bottom margin");
                Check(area.Contains(Layout.Window(area,dpi)),"default window");
                Check(area.Contains(Layout.Window(area,dpi,new Rectangle(-9000,5000,7000,2000))),"display disconnected");
                count++;
            }
        Check(Layout.IsHome("https://relethe.example/index.html?relethe_update=1.0.9"),"home");
        foreach (string bad in new[]{"http://relethe.example/index.html","https://relethe.example/ui-preview.html",
            "https://relethe.example.attacker.test/index.html","https://relethe.example:85/index.html","https://relethe.example@other.test/index.html"})
            Check(!Layout.IsHome(bad),"reject non-home sender");
        Check(!Layout.AllowedLink("file:///C:/demo.txt") && !Layout.AllowedLink("javascript:void(0)") &&
            Layout.AllowedLink("https://github.com/Sy001-jpj/ReLethe-Full-code"),"external link policy");
        Check(Layout.IsReplyId("preview") && Layout.IsReplyId(Guid.NewGuid().ToString()) &&
            !Layout.IsReplyId(null) && !Layout.IsReplyId("dismiss:a"),"reply identifiers");
        Console.WriteLine("Passed: {0} display/scale combinations, restore, URL and reply routing", count);
    }
}
