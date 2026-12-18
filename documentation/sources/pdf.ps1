# Met à jour la table des matières des DOCX puis les exporte en PDF avec Microsoft Word (Windows).
# Usage : powershell -ExecutionPolicy Bypass -File pdf.ps1
$ErrorActionPreference = 'Stop'
$dossier = Split-Path -Parent $PSScriptRoot
$documents = @('Documentation_Technique_Conakry_Market', 'Guide_Utilisateur_Conakry_Market')

function Noter($t) { $l = (Get-Date).ToString('HH:mm:ss') + ' ' + $t; Add-Content -Path (Join-Path $PSScriptRoot 'pdf.log') -Value $l -Encoding utf8; Write-Output $l }
if ($args.Count -gt 0) { $documents = $args }
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  foreach ($nom in $documents) {
    $docx = Join-Path $dossier "$nom.docx"
    $pdf = Join-Path $dossier "$nom.pdf"
    if (-not (Test-Path $docx)) { Noter "absent : $docx"; continue }
    Noter "ouverture : $nom"
    $doc = $word.Documents.Open($docx, $false, $false, $false)
    Noter "mise à jour des champs"
    # Deux passes : la pagination dépend de la longueur de la table des matières.
    foreach ($passe in 1..2) {
      foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
      $doc.Fields.Update() | Out-Null
      $doc.Repaginate()
    }
    Noter "enregistrement et export PDF"
    $doc.Save()
    Noter 'export'
    # 17 = wdFormatPDF (SaveAs2 ; ExportAsFixedFormat bloque en automatisation).
    $doc.SaveAs2([string]$pdf, 17)
    Noter 'pdf écrit'
    $pages = $doc.ComputeStatistics(2)
    $doc.Close($false)
    Noter "$nom : $pages pages"
  }
} finally {
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
