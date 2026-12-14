$ghidraPath = "C:\Users\hoang\Downloads\desktop\ghidra_12.1.2_PUBLIC\support\analyzeHeadless.bat"
$scriptPath = "D:\desktop\Tools\platform-tools\Geo"
$outBase = "D:\desktop\Tools\platform-tools\Geo\ghidra_output"
$projDir = "D:\desktop\Tools\platform-tools\Geo\ghidra_proj"

$projects = @("GeoDash_arm64-v8a", "GeoDash_armeabi-v7a")

foreach ($proj in $projects) {
    $arch = $proj.Split("_")[1]
    $outDir = Join-Path $outBase $arch
    
    Write-Host "Exporting C code for project: $proj"
    & $ghidraPath $projDir $proj -process "*" -noanalysis -scriptPath $scriptPath -postScript ExportDecompiledC.java $outDir
}
Write-Host "Finished exporting!"
