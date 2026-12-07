param(
    [Parameter(Mandatory = $true)][string]$SrcPath,
    [Parameter(Mandatory = $true)][string]$OutPngPath,
    [string]$PreviewPath = "",
    [string]$GridPath = "",
    [ValidateSet("green", "magenta", "auto")][string]$Mode = "green",
    [int]$TargetHeight = 192,
    [switch]$KeepAllComponents
)

Add-Type -AssemblyName System.Drawing

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class GenericMascotSpriteExtractor {
    public static string Extract(
        string srcPath,
        string outPngPath,
        string previewPath,
        string gridPath,
        string mode,
        int targetHeight,
        bool keepAllComponents
    ) {
        using (var srcRaw = new Bitmap(srcPath))
        using (var bmp = new Bitmap(srcRaw.Width, srcRaw.Height, PixelFormat.Format32bppArgb)) {
            using (var g = Graphics.FromImage(bmp)) {
                g.DrawImage(srcRaw, 0, 0, srcRaw.Width, srcRaw.Height);
            }
            int w = bmp.Width;
            int h = bmp.Height;
            var rect = new Rectangle(0, 0, w, h);
            var bd = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            byte[] buf = new byte[Math.Abs(bd.Stride) * h];
            Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
            int stride = bd.Stride;

            bool[] isFg = new bool[w * h];
            double bgR = 0, bgG = 0, bgB = 0;

            if (mode == "green") {
                for (int y = 0; y < h; y++) {
                    for (int x = 0; x < w; x++) {
                        int idx = y * stride + x * 4;
                        int b = buf[idx], g2 = buf[idx + 1], r = buf[idx + 2];
                        int maxRB = Math.Max(r, b);
                        bool isBg = (g2 > 110 && (g2 - maxRB) > 38);
                        isFg[y * w + x] = !isBg;
                    }
                }
            } else if (mode == "magenta") {
                for (int y = 0; y < h; y++) {
                    for (int x = 0; x < w; x++) {
                        int idx = y * stride + x * 4;
                        int b = buf[idx], g2 = buf[idx + 1], r = buf[idx + 2];
                        int minRB = Math.Min(r, b);
                        bool isBg = (minRB > 110 && (minRB - g2) > 45 && Math.Abs(r - b) < 70);
                        isFg[y * w + x] = !isBg;
                    }
                }
            } else {
                // Auto mode: median sample along left/right borders + border BFS flood-fill
                int[,] pts = new int[,] { {4,4}, {w-5,4}, {4,h-5}, {4,h/4}, {w-5,h/4}, {4,h/2}, {w-5,h/2}, {4,3*h/4} };
                var rs = new List<int>(); var gs = new List<int>(); var bs = new List<int>();
                for (int i = 0; i < pts.GetLength(0); i++) {
                    int idx = pts[i,1] * stride + pts[i,0] * 4;
                    bs.Add(buf[idx]); gs.Add(buf[idx+1]); rs.Add(buf[idx+2]);
                }
                rs.Sort(); gs.Sort(); bs.Sort();
                bgR = rs[rs.Count/2]; bgG = gs[gs.Count/2]; bgB = bs[bs.Count/2];

                Func<int, double> distToBg = (idx) => {
                    double db = buf[idx] - bgB;
                    double dg = buf[idx+1] - bgG;
                    double dr = buf[idx+2] - bgR;
                    return Math.Sqrt(dr*dr + dg*dg + db*db);
                };

                bool[] isBg = new bool[w * h];
                var qBg = new Queue<int>();
                Action<int, int> seed = (x, y) => {
                    int p = y * w + x;
                    if (isBg[p]) return;
                    int idx = y * stride + x * 4;
                    if (distToBg(idx) < 14.5) {
                        isBg[p] = true;
                        qBg.Enqueue(p);
                    }
                };
                for (int x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
                for (int y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
                int[] adx = { -1, 1, 0, 0 };
                int[] ady = { 0, 0, -1, 1 };
                while (qBg.Count > 0) {
                    int cur = qBg.Dequeue();
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 4; d++) {
                        int nx = cx + adx[d], ny = cy + ady[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int np = ny * w + nx;
                        if (isBg[np]) continue;
                        if (distToBg(ny * stride + nx * 4) < 14.5) {
                            isBg[np] = true;
                            qBg.Enqueue(np);
                        }
                    }
                }
                for (int i = 0; i < w * h; i++) isFg[i] = !isBg[i];
            }

            // Keep largest connected component by default to auto-strip corner AI watermarks
            byte[] alpha = new byte[w * h];
            int compCount = 0;
            int bestSize = 0;
            if (keepAllComponents) {
                for (int i = 0; i < w * h; i++) alpha[i] = isFg[i] ? (byte)255 : (byte)0;
            } else {
                int[] comp = new int[w * h];
                int bestComp = 0;
                var q = new Queue<int>();
                int[] dx = { -1, 1, 0, 0 };
                int[] dy = { 0, 0, -1, 1 };
                for (int i = 0; i < w * h; i++) {
                    if (!isFg[i] || comp[i] != 0) continue;
                    compCount++;
                    int size = 0;
                    comp[i] = compCount;
                    q.Enqueue(i);
                    while (q.Count > 0) {
                        int cur = q.Dequeue();
                        size++;
                        int cx = cur % w, cy = cur / w;
                        for (int d = 0; d < 4; d++) {
                            int nx = cx + dx[d], ny = cy + dy[d];
                            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                            int np = ny * w + nx;
                            if (isFg[np] && comp[np] == 0) {
                                comp[np] = compCount;
                                q.Enqueue(np);
                            }
                        }
                    }
                    if (size > bestSize) { bestSize = size; bestComp = compCount; }
                }
                for (int i = 0; i < w * h; i++) alpha[i] = (comp[i] == bestComp) ? (byte)255 : (byte)0;
            }

            // Edge despill & fringe cleanup (2 passes)
            for (int pass = 0; pass < 2; pass++) {
                byte[] nextAlpha = (byte[])alpha.Clone();
                for (int y = 1; y < h - 1; y++) {
                    for (int x = 1; x < w - 1; x++) {
                        int p = y * w + x;
                        if (alpha[p] == 0) continue;
                        bool adjBg = alpha[p - 1] == 0 || alpha[p + 1] == 0 || alpha[p - w] == 0 || alpha[p + w] == 0;
                        if (!adjBg) continue;
                        int idx = y * stride + x * 4;
                        int b = buf[idx], g2 = buf[idx + 1], r = buf[idx + 2];
                        if (mode == "green") {
                            int maxRB = Math.Max(r, b);
                            if (g2 > maxRB + 14) {
                                if (g2 > 90 && maxRB < 70) nextAlpha[p] = 0;
                                else buf[idx + 1] = (byte)Math.Min(g2, maxRB);
                            }
                        } else if (mode == "magenta") {
                            int minRB = Math.Min(r, b);
                            if (minRB > g2 + 18) {
                                if (minRB > 95 && g2 < 65) nextAlpha[p] = 0;
                                else {
                                    buf[idx] = (byte)Math.Min(b, g2 + 18);
                                    buf[idx + 2] = (byte)Math.Min(r, g2 + 18);
                                }
                            }
                        } else {
                            double dist = Math.Sqrt(Math.Pow(r - bgR, 2) + Math.Pow(g2 - bgG, 2) + Math.Pow(b - bgB, 2));
                            if (dist < 26.0) {
                                double t = Math.Max(0.0, Math.Min(1.0, (dist - 11.0) / 15.0));
                                nextAlpha[p] = (byte)Math.Round(t * 255.0);
                                if (t > 0.08 && t < 0.99) {
                                    buf[idx]   = (byte)Math.Max(0, Math.Min(255, Math.Round((b - (1.0 - t) * bgB) / t)));
                                    buf[idx+1] = (byte)Math.Max(0, Math.Min(255, Math.Round((g2 - (1.0 - t) * bgG) / t)));
                                    buf[idx+2] = (byte)Math.Max(0, Math.Min(255, Math.Round((r - (1.0 - t) * bgR) / t)));
                                }
                            }
                        }
                    }
                }
                alpha = nextAlpha;
            }

            int minX = w, minY = h, maxX = 0, maxY = 0;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int p = y * w + x;
                    int idx = y * stride + x * 4;
                    buf[idx + 3] = alpha[p];
                    if (alpha[p] > 16) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            Marshal.Copy(buf, 0, bd.Scan0, buf.Length);
            bmp.UnlockBits(bd);

            int cropW = Math.Max(1, maxX - minX + 1);
            int cropH = Math.Max(1, maxY - minY + 1);
            int outH = Math.Max(32, targetHeight);
            int outW = Math.Max(1, (int)Math.Round((double)cropW * outH / cropH));

            using (var scaled = new Bitmap(outW, outH, PixelFormat.Format32bppArgb)) {
                using (var g = Graphics.FromImage(scaled)) {
                    g.Clear(Color.Transparent);
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = SmoothingMode.HighQuality;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.CompositingQuality = CompositingQuality.HighQuality;
                    using (var ia = new ImageAttributes()) {
                        ia.SetWrapMode(WrapMode.TileFlipXY);
                        g.DrawImage(bmp, new Rectangle(0, 0, outW, outH), minX, minY, cropW, cropH, GraphicsUnit.Pixel, ia);
                    }
                }
                scaled.Save(outPngPath, ImageFormat.Png);

                if (!string.IsNullOrEmpty(previewPath)) {
                    using (var prev = new Bitmap(outW * 2 + 24, outH + 24, PixelFormat.Format32bppArgb)) {
                        using (var g = Graphics.FromImage(prev)) {
                            g.FillRectangle(new SolidBrush(Color.FromArgb(18, 20, 26)), 0, 0, prev.Width / 2, prev.Height);
                            g.FillRectangle(new SolidBrush(Color.FromArgb(244, 246, 250)), prev.Width / 2, 0, prev.Width - prev.Width / 2, prev.Height);
                            g.DrawImage(scaled, 8, 12, outW, outH);
                            g.DrawImage(scaled, outW + 16, 12, outW, outH);
                        }
                        prev.Save(previewPath, ImageFormat.Png);
                    }
                }

                if (!string.IsNullOrEmpty(gridPath)) {
                    using (var grd = new Bitmap(scaled)) {
                        using (var g = Graphics.FromImage(grd))
                        using (var pen = new Pen(Color.FromArgb(220, 239, 68, 68), 1)) {
                            for (int i = 1; i < 10; i++) {
                                int gx = (int)Math.Round(outW * i / 10.0);
                                int gy = (int)Math.Round(outH * i / 10.0);
                                g.DrawLine(pen, gx, 0, gx, outH);
                                g.DrawLine(pen, 0, gy, outW, gy);
                            }
                        }
                        grd.Save(gridPath, ImageFormat.Png);
                    }
                }
            }

            return string.Format("mode={0} src={1}x{2} components={3} crop=({4},{5})-{6}x{7} out={8}x{9}", mode, w, h, compCount, minX, minY, cropW, cropH, outW, outH);
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing
$res = [GenericMascotSpriteExtractor]::Extract($SrcPath, $OutPngPath, $PreviewPath, $GridPath, $Mode, $TargetHeight, [bool]$KeepAllComponents)
Write-Output $res
