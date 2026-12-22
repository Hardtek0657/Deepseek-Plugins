Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinProbe2 {
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
}
"@
$procs = Get-Process | Where-Object { $_.ProcessName -like "*electr*" }
foreach ($p in $procs) {
  $h = $p.MainWindowHandle
  $r = New-Object WinProbe2+RECT
  $hasRect = $false
  if ($h -ne [IntPtr]::Zero) { $hasRect = [WinProbe2]::GetWindowRect($h, [ref]$r) }
  [pscustomobject]@{
    PID = $p.Id; Proc = $p.ProcessName; MainHandle = "$h"; Title = $p.MainWindowTitle;
    IsWindow = if ($h -ne [IntPtr]::Zero) { [WinProbe2]::IsWindow($h) } else { "n/a" };
    Visible = if ($h -ne [IntPtr]::Zero) { [WinProbe2]::IsWindowVisible($h) } else { "n/a" };
    Minimized = if ($h -ne [IntPtr]::Zero) { [WinProbe2]::IsIconic($h) } else { "n/a" };
    Rect = if ($hasRect) { "$($r.L),$($r.T),$($r.R),$($r.B)" } else { "n/a" }
  } | ConvertTo-Json -Compress
}
"COUNT=" + $procs.Count
