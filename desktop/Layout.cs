using System;
using System.Drawing;

namespace ReLethe
{
    internal static class Layout
    {
        public static int Pixels(int units, int dpi) => (int)Math.Round(units * (Math.Max(96, dpi) / 96d));
        public static int Clamp(int n, int min, int max) => Math.Min(Math.Max(n, min), max);

        public static Size Minimum(Rectangle work, int dpi) =>
            new Size(Math.Min(Pixels(890, dpi), work.Width), Math.Min(Pixels(580, dpi), work.Height));

        public static Rectangle Window(Rectangle work, int dpi, Rectangle? saved = null)
        {
            var min = Minimum(work, dpi);
            int w = Clamp(saved?.Width ?? Math.Min(Pixels(1280, dpi), work.Width * 94 / 100), min.Width, work.Width);
            int h = Clamp(saved?.Height ?? Math.Min(Pixels(820, dpi), work.Height * 93 / 100), min.Height, work.Height);
            int left = saved?.Left ?? work.Left + (work.Width - w) / 2;
            int top = saved?.Top ?? work.Top + (work.Height - h) / 2;
            return new Rectangle(Clamp(left, work.Left, work.Right - w), Clamp(top, work.Top, work.Bottom - h), w, h);
        }

        // WorkingArea excludes the taskbar. Secondary monitors may have negative coordinates.
        public static Rectangle Alert(Rectangle work, int dpi)
        {
            int pad = Math.Min(Pixels(18, dpi), Math.Min(work.Width, work.Height) / 12);
            int w = Math.Min(Pixels(394, dpi), work.Width - 2 * pad);
            int h = Math.Min(Pixels(192, dpi), work.Height - 2 * pad);
            return new Rectangle(work.Left + pad, work.Bottom - pad - h, w, h);
        }

        public static bool IsHome(string url)
        {
            Uri uri;
            return Uri.TryCreate(url, UriKind.Absolute, out uri)
                && uri.Scheme == Uri.UriSchemeHttps && uri.Host == "relethe.example" && uri.IsDefaultPort
                && uri.UserInfo.Length == 0 && uri.AbsolutePath == "/index.html";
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
