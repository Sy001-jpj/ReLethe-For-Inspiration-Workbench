using System;
using System.Drawing;
using System.Globalization;
using System.IO;

namespace ReLethe
{
    // Save the original rectangle and the DPI it was sampled at. This avoids
    // rounding twice or persisting a temporary limit from a smaller monitor.
    internal sealed class StartupSize
    {
        public static readonly StartupSize Default = new StartupSize(new Size(1280,800),96,false);
        private readonly Size original;
        private readonly int dpi;
        public bool FromCodex { get; }

        private StartupSize(Size size, int sourceDpi, bool fromCodex)
        {
            original = size;
            dpi = sourceDpi;
            FromCodex = fromCodex;
        }

        public static StartupSize Capture(int width, int height, int sourceDpi)
        {
            if (width<480 || width>65536 || height<320 || height>65536 ||
                sourceDpi<96 || sourceDpi>768) return null;
            var logical = Layout.MatchDpi(new Size(width,height),sourceDpi,96);
            if (logical.Width<480 || logical.Height<320) return null;
            return new StartupSize(new Size(width,height),sourceDpi,true);
        }

        public Size At(int targetDpi) => Layout.MatchDpi(original,dpi,targetDpi);

        public static StartupSize LoadOrCreate(string file, Func<StartupSize> sample, out bool saved)
        {
            saved = true;
            try
            {
                if (File.Exists(file))
                {
                    var value = File.ReadAllText(file).Trim();
                    if (value=="default") return Default;
                    var fields = value.Split(',');
                    int w,h,d;
                    if (fields.Length==3 && int.TryParse(fields[0],out w) &&
                        int.TryParse(fields[1],out h) && int.TryParse(fields[2],out d))
                    {
                        var previous = Capture(w,h,d);
                        if (previous!=null) return previous;
                    }
                }
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            var selected = sample() ?? Default;
            saved = selected.TrySave(file);
            return selected;
        }

        public bool TrySave(string file)
        {
            var text = FromCodex ? string.Format(CultureInfo.InvariantCulture,"{0},{1},{2}",
                       original.Width,original.Height,dpi) : "default";
            var temp = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllText(temp,text);
                if (File.Exists(file)) File.Replace(temp,file,null);
                else File.Move(temp,file);
                return true;
            }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
            finally
            {
                try { if (File.Exists(temp)) File.Delete(temp); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
    }
}
