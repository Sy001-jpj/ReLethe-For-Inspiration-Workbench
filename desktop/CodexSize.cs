using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace ReLethe
{
    // Inspect only the restored geometry of a visible Codex desktop window.
    // Never move it or query its title, document, command line or screen contents.
    internal static class CodexSize
    {
        [StructLayout(LayoutKind.Sequential)]
        private struct WindowPlacement
        {
            public int Length, Flags, ShowCommand;
            public Point MinPosition, MaxPosition;
            public int Left, Top, Right, Bottom;
        }

        [DllImport("user32.dll")]
        private static extern bool GetWindowPlacement(IntPtr window, ref WindowPlacement placement);
        [DllImport("user32.dll")]
        private static extern uint GetDpiForWindow(IntPtr window);

        public static int WindowDpi(IntPtr handle, int fallback)
        {
            try
            {
                int dpi = (int)GetDpiForWindow(handle);
                return dpi>=96 && dpi<=768 ? dpi : fallback;
            }
            catch (EntryPointNotFoundException) { return fallback; }
        }

        public static StartupSize On(Screen target)
        {
            Process[] candidates;
            try { candidates = Process.GetProcessesByName("Codex"); }
            catch (InvalidOperationException) { return null; }
            catch (System.ComponentModel.Win32Exception) { return null; }
            StartupSize match = null;
            try
            {
                foreach (var process in candidates)
                {
                    try
                    {
                        IntPtr window = process.MainWindowHandle;
                        if (window == IntPtr.Zero) continue;
                        var p = new WindowPlacement { Length = Marshal.SizeOf(typeof(WindowPlacement)) };
                        if (!GetWindowPlacement(window,ref p)) continue;
                        int w = p.Right-p.Left, h = p.Bottom-p.Top;
                        var size = StartupSize.Capture(w,h,WindowDpi(window,0));
                        if (size==null) continue;
                        if (Screen.FromHandle(window).DeviceName==target.DeviceName) return size;
                        if (match==null) match = size;
                    }
                    catch (InvalidOperationException) { /* The window can close during launch. */ }
                    catch (System.ComponentModel.Win32Exception) { }
                    catch (EntryPointNotFoundException) { return null; }
                }
            }
            finally { foreach (var process in candidates) process.Dispose(); }
            return match;
        }
    }
}
