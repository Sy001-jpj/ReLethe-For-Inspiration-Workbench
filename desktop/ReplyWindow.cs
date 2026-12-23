using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace ReLethe
{
    internal sealed class Reply
    {
        public string type { get; set; }
        public string id { get; set; }
        public string name { get; set; }
        public string status { get; set; }
        public string hint { get; set; }
        public string detail { get; set; }
        public string settings { get; set; }
        public string close { get; set; }
        public bool dark { get; set; }
    }

    // A separate, unowned window stays visible when the workbench is minimized.
    internal sealed class ReplyWindow : Form
    {
        private readonly Reply item;
        private readonly Image logo;
        private readonly Action<string> onAction;
        private readonly Timer life = new Timer { Interval = 9000 };
        private int hover = -1;
        private bool paused, finished;
        private readonly Rectangle[] buttons = new Rectangle[3];
        private readonly ToolTip tips = new ToolTip();
        public string ReplyId => item.id;
        protected override bool ShowWithoutActivation => true;
        protected override CreateParams CreateParams
        {
            get
            {
                var p = base.CreateParams;
                p.ExStyle |= 0x08000000 | 0x00000080; // WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW
                return p;
            }
        }
        public ReplyWindow(Reply data, Image image, Screen screen, int dpi, Action<string> action)
        {
            item = data; logo = image; onAction = action;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            DoubleBuffered = true;
            BackColor = ColorFor(0xffffff, 0x202226);
            AccessibleName = Text = "ReLethe · " + item.status + " · " + item.name;
            Bounds = ReLethe.Layout.Alert(screen.WorkingArea, dpi);
            Shown += (s, e) => { Bounds = ReLethe.Layout.Alert(screen.WorkingArea, DeviceDpi); Reflow(); life.Start(); };
            life.Tick += (s, e) => Finish("dismiss");
            Reflow();
        }

        private int Px(int n) => (int)Math.Round(n * Math.Min(ClientSize.Height / 192d, ClientSize.Width / 394d));
        private Color ColorFor(int day, int night) => Color.FromArgb(unchecked((int)0xff000000) | (item.dark ? night : day));
        private static GraphicsPath Round(Rectangle box, int radius)
        {
            int d = Math.Max(1, Math.Min(2 * radius, Math.Min(box.Width, box.Height)));
            var path = new GraphicsPath();
            path.AddArc(box.Left, box.Top, d, d, 180, 90);
            path.AddArc(box.Right-d, box.Top, d, d, 270, 90);
            path.AddArc(box.Right-d, box.Bottom-d, d, d, 0, 90);
            path.AddArc(box.Left, box.Bottom-d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
        private void Reflow()
        {
            using (var shape = Round(ClientRectangle, Px(20))) Region = new Region(shape);
            buttons[0] = new Rectangle(Width-Px(72), Px(12), Px(30), Px(30));
            buttons[1] = new Rectangle(Width-Px(39), Px(12), Px(30), Px(30));
            buttons[2] = new Rectangle(Px(20), Height-Px(60), Width-Px(40), Px(40));
            Invalidate();
        }
        private void Caption(Graphics g, string label, int size, bool bold, Rectangle rect, Color color, bool center=false)
        {
            using (var font = new Font("Segoe UI", Math.Max(1,Px(size)), bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel))
                TextRenderer.DrawText(g, label, font, rect, color,
                    TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix |
                    TextFormatFlags.SingleLine | TextFormatFlags.NoPadding |
                    (center ? TextFormatFlags.HorizontalCenter : TextFormatFlags.Left));
        }
        private void Fill(Graphics g, Rectangle bounds, int radius, Color c)
        {
            using (var brush = new SolidBrush(c))
            using (var shape = Round(bounds, Px(radius))) g.FillPath(brush, shape);
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            Color ink = ColorFor(0x171a1d, 0xf3f6f5), muted = ColorFor(0x676d75, 0xb8bec6);
            Color tint = ColorFor(0xe2f2ef, 0x234841), accent = ColorFor(0x126459, 0x91e2d4);
            Color soft = ColorFor(0xf1f3f4, 0x33363c);
            using (var pen = new Pen(ColorFor(0xe1e5e7, 0x46494f), Math.Max(1, Px(1))))
            using (var shape = Round(new Rectangle(0,0,Width-1,Height-1),Px(20))) g.DrawPath(pen,shape);
            g.DrawImage(logo, new Rectangle(Px(19),Px(14),Px(27),Px(27)));
            Caption(g, "ReLethe", 15, true, new Rectangle(Px(51),Px(12),Px(150),Px(30)), ink);
            if (hover == 0 || hover == 1) Fill(g, buttons[hover], 10, soft);
            using (var pen = new Pen(muted, Math.Max(1f, Px(2)*.85f)))
            {
                int x = buttons[0].Left+Px(15), y = buttons[0].Top+Px(15), r = Px(8);
                var points = new PointF[6];
                for (int i=0; i<6; i++)
                {
                    double angle = (i+.5) * Math.PI / 3;
                    points[i] = new PointF(x + r*(float)Math.Cos(angle), y + r*(float)Math.Sin(angle));
                }
                g.DrawPolygon(pen,points);
                g.DrawEllipse(pen,x-Px(3),y-Px(3),Px(6),Px(6));
                x = buttons[1].Left+Px(15); r = Px(6);
                g.DrawLine(pen,x-r,y-r,x+r,y+r); g.DrawLine(pen,x-r,y+r,x+r,y-r);
            }
            var badge = new Rectangle(Px(20),Px(58),Px(59),Px(25));
            Fill(g, badge, 6, tint);
            Caption(g,item.status,13,false,badge,accent,true);
            Caption(g,item.name,16,true,new Rectangle(Px(87),Px(56),Width-Px(107),Px(29)),ink);
            Caption(g,item.hint,14,false,new Rectangle(Px(20),Px(88),Width-Px(40),Px(27)),muted);
            Fill(g,buttons[2],20,hover==2?tint:soft);
            Caption(g,item.detail,15,true,buttons[2],hover==2?accent:ink,true);
        }
        private int Hit(Point p) => Array.FindIndex(buttons, b => b.Contains(p));
        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            paused = true; life.Stop();
            int next = Hit(e.Location);
            if (hover == next) return;
            hover = next;
            Cursor = next >= 0 ? Cursors.Hand : Cursors.Default;
            tips.SetToolTip(this, next==0 ? item.settings : next==1 ? item.close : "");
            Invalidate();
        }
        protected override void OnMouseLeave(EventArgs e)
        {
            base.OnMouseLeave(e);
            if (paused && !finished) life.Start();
            paused = false; hover = -1; Invalidate();
        }
        protected override void OnMouseUp(MouseEventArgs e)
        {
            base.OnMouseUp(e);
            if (e.Button != MouseButtons.Left) return;
            int hit = Hit(e.Location);
            if (hit >= 0) Finish(hit==0 ? "settings" : hit==1 ? "dismiss" : "details");
        }
        private void Finish(string action)
        {
            if (finished) return;
            finished = true;
            life.Stop();
            Close();
            onAction(action);
        }
        protected override void Dispose(bool disposing)
        {
            if (disposing) { finished = true; life.Dispose(); tips.Dispose(); }
            base.Dispose(disposing);
        }
    }
}
