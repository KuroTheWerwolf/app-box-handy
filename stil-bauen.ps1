# Setzt style.css zusammen: Schriften + Tokens + Bausteine aus dem Design-System + layout.css.
# Aufruf: powershell -ExecutionPolicy Bypass -File stil-bauen.ps1
$hier = $PSScriptRoot
$ds = Join-Path (Split-Path $hier) "App-Box-Design"
$t = Get-Content "$ds\tokens.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$css = New-Object Text.StringBuilder
[void]$css.AppendLine(":root {")
foreach ($k in $t.color.tokens) { [void]$css.AppendLine("  --$($k.name): $($k.value);") }
foreach ($fam in 'spacing', 'radius', 'shadow') { foreach ($k in $t.$fam.tokens) { [void]$css.AppendLine("  --$($k.name): $($k.value);") } }
foreach ($p in $t.type.families.PSObject.Properties) { [void]$css.AppendLine("  --font-$($p.Name): $($p.Value);") }
[void]$css.AppendLine("}")
foreach ($g in $t.type.groups) { foreach ($st in $g.styles) {
  $f = if ($st.family) { $st.family } else { $g.family }
  $ls = if ($st.letterSpacing) { "letter-spacing: $($st.letterSpacing);" } else { "" }
  [void]$css.AppendLine(".$($st.name) { font-family: var(--font-$f); font-size: $($st.fontSize); line-height: $($st.lineHeight); font-weight: $($st.fontWeight); $ls }") } }
$fonts = @"
/* Schriften (OFL), lokal statt von Google */
@font-face { font-family: "Inter"; src: url("fonts/inter.woff2") format("woff2"); font-weight: 400 700; font-display: swap; }
@font-face { font-family: "Sora"; src: url("fonts/sora.woff2") format("woff2"); font-weight: 600 700; font-display: swap; }
@font-face { font-family: "JetBrains Mono"; src: url("fonts/jetbrains-mono.woff2") format("woff2"); font-weight: 500; font-display: swap; }
"@
$bundle = (Get-Content "$ds\components\bundle.css" -Raw -Encoding UTF8) -replace '(?m)^@import[^\n]*\n', ''
$lay = Get-Content "$hier\layout.css" -Raw -Encoding UTF8
$kopf = "/* App-Box Handy: erzeugt von stil-bauen.ps1 aus App-Box-Design (tokens.json, bundle.css) und layout.css. Nicht von Hand ändern. */`n"
[IO.File]::WriteAllText("$hier\style.css", $kopf + $fonts + "`n" + $css.ToString() + "`n" + $bundle + "`n" + $lay, (New-Object Text.UTF8Encoding $false))
"style.css: " + (Get-Item "$hier\style.css").Length + " Bytes"
