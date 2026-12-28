& {
    $ErrorActionPreference = 'Stop'
    if ($env:OS -ne 'Windows_NT' -or [Runtime.InteropServices.RuntimeInformation]::OSArchitecture -ne 'X64') {
        throw 'This build requires Windows x64.'
    }
    $dest = if ($env:BBUN_BIN_DIR) { $env:BBUN_BIN_DIR } else { Join-Path $env:LOCALAPPDATA 'bbun\bin' }
    if (![IO.Path]::IsPathRooted($dest)) { throw 'Use an absolute BBUN_BIN_DIR.' }
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
    New-Item -ItemType Directory -Path $tmp | Out-Null
    try {
        $base = 'https://github.com/notacatco/bloody-bun/releases/latest/download'
        $name = 'bbun-windows-x86_64.zip'
        $zip = Join-Path $tmp $name
        $sums = Join-Path $tmp 'SHA256SUMS.txt'
        Invoke-WebRequest -UseBasicParsing -Uri "$base/$name" -OutFile $zip
        Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS.txt" -OutFile $sums
        $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash
        if ((Get-Content -LiteralPath $sums) -notcontains "$hash  $name") { throw 'bbun checksum mismatch.' }
        Expand-Archive -LiteralPath $zip -DestinationPath $tmp
        $exe = Join-Path $tmp 'bbun.exe'
        & $exe --version
        if ($LASTEXITCODE -ne 0) { throw 'bbun failed its version check.' }
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
        $target = Join-Path $dest 'bbun.exe'
        if (Test-Path -LiteralPath $target -PathType Container) { throw 'bbun.exe is a directory.' }
        Move-Item -LiteralPath $exe -Destination $target -Force
        Write-Output "Installed $target"
        if (($env:Path -split ';') -notcontains $dest) {
            $env:Path = "$dest;$env:Path"
            Write-Output "Add $dest to your user PATH for future sessions."
        }
    } finally {
        Remove-Item -LiteralPath $tmp -Recurse -Force
    }
}
