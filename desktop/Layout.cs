using System;
using System.Drawing;

namespace ReLethe
{
    // A saved preference arms the behavior. The live window state controls visibility.
    internal sealed class WidgetSession
    {
        public string Config { get; private set; }
        public bool Enabled => Config != null;
        private bool hidden;
        public bool ShouldShow(bool minimized) => Enabled && minimized && !hidden;
        public void HideUntilRestored() { hidden = true; }
        public void Restored() { hidden = false; }
        public static bool IsCommand(string action) =>
            action=="restart" || action=="settings" || action=="hide" || action=="exit";
        public void Configure(string value) { Config = value; }
        public void Disable() { Config = null; hidden = false; }
    }

    internal static class Layout
    {
        public static int Pixels(int units, int dpi) => (int)Math.Round(units * (Math.Max(96, dpi) / 96d));
        public static int Clamp(int n, int min, int max) => Math.Min(Math.Max(n, min), max);

        public static Size Minimum(Rectangle work, int dpi, Size? start = null) =>
            new Size(Math.Min(Math.Min(Pixels(890,dpi),work.Width),start?.Width ?? work.Width),
                     Math.Min(Math.Min(Pixels(580,dpi),work.Height),start?.Height ?? work.Height));

        // Match the normal window rectangle rather than minimized/maximized bounds.
        // Scale only once when the two applications are on different monitors.
        public static Size MatchDpi(Size source, int sourceDpi, int targetDpi)
        {
            double ratio = Math.Max(96,targetDpi)/(double)Math.Max(96,sourceDpi);
            return new Size((int)Math.Round(source.Width*ratio),(int)Math.Round(source.Height*ratio));
        }

        public static Rectangle Window(Rectangle work, int dpi, Size? requested = null)
        {
            Size preferred = requested ?? StartupSize.Default.At(dpi);
            int w = Clamp(preferred.Width, Math.Min(work.Width,Pixels(480,dpi)), work.Width);
            int h = Clamp(preferred.Height, Math.Min(work.Height,Pixels(320,dpi)), work.Height);
            return new Rectangle(work.Left+(work.Width-w)/2,work.Top+(work.Height-h)/2,w,h);
        }

        // WorkingArea excludes the taskbar. Secondary monitors may have negative coordinates.
        public static Rectangle Alert(Rectangle work, int dpi)
        {
            int pad = Math.Min(Pixels(18, dpi), Math.Min(work.Width, work.Height) / 12);
            int w = Math.Min(Pixels(394, dpi), work.Width - 2 * pad);
            int h = Math.Min(Pixels(192, dpi), work.Height - 2 * pad);
            return new Rectangle(work.Left + pad, work.Bottom - pad - h, w, h);
        }

        public const int BallSize = 56, ButtonWidth = 240, ButtonHeight = 56, ButtonGap = 12;
        public const int EditorWidth = 448, EditorHeight = 320;

        // WebView2 can rasterize at a different scale than WinForms reports.
        // At startup the ball is square and stable. Cross-check its actual CSS
        // viewport against the host client area before choosing the scale.
        public static int WidgetDpi(int fallback, double scale, Size client, int cssWidth, int cssHeight)
        {
            int reported = scale>=1 && scale<=6 ? (int)Math.Round(scale*96) : Clamp(fallback,96,576);
            if (cssWidth<12 || cssHeight<12 || client.Width<1 || client.Height<1) return reported;
            double x=client.Width/(double)cssWidth, y=client.Height/(double)cssHeight;
            if (x<0.98 || x>6 || Math.Abs(x-y)>0.06) return reported;
            if (Math.Abs(x*96-reported)<4) return reported;
            return Clamp((int)Math.Round((x+y)*48),96,576);
        }

        // The remembered point represents the centre of the ball, even when
        // the panel has to open off-centre near an edge of a display.
        public static Rectangle Widget(Rectangle work, int dpi, Point anchor, bool expanded)
        {
            int ball = Math.Min(Pixels(BallSize, dpi), Math.Min(work.Width, work.Height));
            int w = expanded ? Math.Min(Pixels(EditorWidth, dpi), work.Width) : ball;
            int h = expanded ? Math.Min(Pixels(EditorHeight, dpi), work.Height) : ball;
            int left = Clamp(anchor.X, work.Left, work.Right) - w/2;
            int top = Clamp(anchor.Y, work.Top, work.Bottom) - h/2;
            return new Rectangle(Clamp(left,work.Left,work.Right-w),Clamp(top,work.Top,work.Bottom-h),w,h);
        }
        public static Point Center(Rectangle r) => new Point(r.Left+r.Width/2,r.Top+r.Height/2);

        public static Rectangle HoverStrip(Rectangle work, int dpi, Point anchor, out bool reverse)
        {
            var ball = Widget(work,dpi,anchor,false);
            int extra = Math.Min(work.Width-ball.Width,Pixels(ButtonWidth,dpi)+Pixels(ButtonGap,dpi));
            int leftRoom = ball.Left-work.Left, rightRoom = work.Right-ball.Right;
            // Prefer a button on the left even in the left half of the desktop.
            reverse = leftRoom<extra && rightRoom>leftRoom;
            // Narrow screens can fit a shorter action without displacing the boat.
            int room = reverse ? rightRoom : leftRoom;
            if (room>=Pixels(184,dpi)) extra = Math.Min(extra,room);
            int w = ball.Width+extra;
            int x = reverse ? ball.Left : ball.Right-w;
            return new Rectangle(Clamp(x,work.Left,work.Right-w),ball.Top,w,ball.Height);
        }

        public static Rectangle HoverButton(Size client, int dpi, bool reverse)
        {
            int width = Math.Max(1,client.Width-client.Height-Pixels(ButtonGap,dpi));
            int height = Math.Min(Math.Min(client.Height,width),Pixels(ButtonHeight,dpi));
            return new Rectangle(reverse ? client.Width-width : 0,(client.Height-height)/2,width,height);
        }

        public static Rectangle WidgetMenu(Rectangle work,int dpi,Point anchor,
                                           out bool reverse,out Rectangle card,out Rectangle orb)
        {
            var ball = Widget(work,dpi,anchor,false);
            int gap = Pixels(ButtonGap,dpi);
            int extra = Math.Min(work.Width-ball.Width,Pixels(176,dpi)+gap);
            int leftRoom = ball.Left-work.Left, rightRoom = work.Right-ball.Right;
            reverse = leftRoom<extra && rightRoom>leftRoom;
            int room = reverse ? rightRoom : leftRoom;
            if (room>=Pixels(140,dpi)) extra = Math.Min(extra,room);
            int w = ball.Width+extra, h = Math.Min(work.Height,Pixels(188,dpi));
            int x = Clamp(reverse ? ball.Left : ball.Right-w,work.Left,work.Right-w);
            int y = Clamp(ball.Top+(ball.Height-h)/2,work.Top,work.Bottom-h);
            orb = new Rectangle(reverse?0:extra,ball.Top-y,ball.Width,ball.Height);
            card = new Rectangle(reverse?ball.Width+gap:0,0,Math.Max(1,extra-gap),h);
            return new Rectangle(x,y,w,h);
        }

        public static bool IsHome(string url) => IsLocalPage(url, "/index.html");
        public static bool IsWidget(string url) => IsLocalPage(url, "/widget.html");
        private static bool IsLocalPage(string url, string path)
        {
            Uri uri;
            return Uri.TryCreate(url, UriKind.Absolute, out uri)
                && uri.Scheme == Uri.UriSchemeHttps && uri.Host == "relethe.example" && uri.IsDefaultPort
                && uri.UserInfo.Length == 0 && uri.AbsolutePath == path;
        }

        public static bool AllowedLink(string url)
        {
            Uri uri;
            return Uri.TryCreate(url, UriKind.Absolute, out uri) &&
                (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
                && uri.UserInfo.Length == 0 && uri.Host != "relethe.example";
        }

        public static bool IsReplyId(string id)
        {
            Guid parsed;
            return id == "preview" || Guid.TryParseExact(id, "D", out parsed);
        }
    }
}
