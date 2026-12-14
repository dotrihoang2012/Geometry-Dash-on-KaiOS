$ghidraPath = "C:\Users\hoang\Downloads\desktop\ghidra_12.1.2_PUBLIC\support\analyzeHeadless.bat"
$scriptPath = "D:\desktop\Tools\platform-tools\Geo"
$geoPath = "D:\desktop\Tools\platform-tools\Geo\geometry-dash"
$outBase = "D:\desktop\Tools\platform-tools\Geo\ghidra_output"
$projDir = "D:\desktop\Tools\platform-tools\Geo\ghidra_proj"

New-Item -ItemType Directory -Force -Path $outBase | Out-Null
New-Item -ItemType Directory -Force -Path $projDir | Out-Null

$soFiles = Get-ChildItem -Path $geoPath -Filter "*.so" -Recurse

foreach ($file in $soFiles) {
    $arch = $file.Directory.Name
    $outDir = Join-Path $outBase $arch
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null
    
    $projName = "GeoDash_$arch"
    
    Write-Host "Starting analysis for $($file.FullName) (Output: $outDir)..."
    # Execute Ghidra headless
    & $ghidraPath $projDir $projName -import $file.FullName -scriptPath $scriptPath -postScript ExportDecompiledC.py $outDir
    Write-Host "Finished $($file.FullName)"
}
Write-Host "All decompilation tasks completed."
