$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

function Say($text) {
  Write-Host $text
}

function Test-NodeVersion([string]$Exe) {
  if (-not (Test-Path $Exe)) { return $false }
  try {
    $version = & $Exe -p "process.versions.node"
    $major = [int]($version.Split(".")[0])
    return $major -ge 20
  } catch {
    return $false
  }
}

function Test-PortOpen([int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $client.Connect("127.0.0.1", $Port)
    return $true
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

function Get-PortableNode {
  $nodeHome = Join-Path $Root "tools\node"
  $nodeExe = Join-Path $nodeHome "node.exe"
  if (Test-NodeVersion $nodeExe) { return $nodeExe }

  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "win-arm64" } else { "win-x64" }
  Say "Node.js를 받는 중입니다. 처음 한 번만 인터넷이 필요합니다."
  $index = Invoke-RestMethod "https://nodejs.org/dist/index.json"
  $release = $index | Where-Object { $_.lts -and $_.version } | Select-Object -First 1
  if (-not $release) { throw "Node.js 목록을 가져오지 못했습니다. 인터넷 연결을 확인하세요." }
  $version = $release.version
  $name = "node-$version-$arch"
  $zipUrl = "https://nodejs.org/dist/$version/$name.zip"
  $cache = Join-Path $Root "tools\cache"
  New-Item -ItemType Directory -Force -Path $cache | Out-Null
  $zip = Join-Path $cache "$name.zip"
  Invoke-WebRequest $zipUrl -OutFile $zip
  $extract = Join-Path $cache $name
  if (Test-Path $extract) { Remove-Item $extract -Recurse -Force }
  Expand-Archive $zip -DestinationPath $cache
  if (Test-Path $nodeHome) { Remove-Item $nodeHome -Recurse -Force }
  New-Item -ItemType Directory -Force -Path (Split-Path $nodeHome) | Out-Null
  Move-Item (Join-Path $cache $name) $nodeHome
  if (-not (Test-NodeVersion $nodeExe)) { throw "Node.js 설치에 실패했습니다." }
  return $nodeExe
}

Say ""
Say "방송 그래픽을 준비합니다."
Say ""

if (Test-PortOpen 4173) {
  Say "이미 켜져 있습니다. 운영 화면을 엽니다."
  Start-Process "http://127.0.0.1:4173/control/"
  exit 0
}

$nodeExe = $null
$systemNode = Get-Command node -ErrorAction SilentlyContinue
if ($systemNode -and (Test-NodeVersion $systemNode.Source)) {
  $nodeExe = $systemNode.Source
} else {
  $nodeExe = Get-PortableNode
}
$nodeDir = Split-Path $nodeExe
$env:Path = "$nodeDir;$env:Path"

if (-not (Test-Path (Join-Path $Root "node_modules"))) {
  Say "필요한 패키지를 설치합니다. 처음에는 몇 분 걸립니다."
  & npm install --no-fund --no-audit
  if ($LASTEXITCODE -ne 0) { throw "패키지 설치에 실패했습니다." }
}

$overlayReady = Test-Path (Join-Path $Root "apps\overlay\dist\index.html")
$controlReady = Test-Path (Join-Path $Root "apps\control\dist\index.html")
$sourceFiles = Get-ChildItem -Path (Join-Path $Root "packages"), (Join-Path $Root "apps") -Recurse -File -Include *.tsx,*.ts,*.css -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch "\\dist\\" -and $_.FullName -notmatch "\\node_modules\\" }
$newestSource = ($sourceFiles | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime
$overlayBuilt = (Get-Item (Join-Path $Root "apps\overlay\dist\index.html") -ErrorAction SilentlyContinue).LastWriteTime
$stale = $overlayReady -and $newestSource -and $overlayBuilt -and $newestSource -gt $overlayBuilt
if (-not ($overlayReady -and $controlReady) -or $stale) {
  Say "방송 화면을 최신 버전으로 만들고 있습니다."
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw "화면 빌드에 실패했습니다." }
}

Say ""
Say "이 창을 끄면 방송이 멈춥니다."
Say "운영 콘솔   http://127.0.0.1:4173/control/"
Say "OBS 화면    http://127.0.0.1:4173/overlay/"
Say ""

Start-Process powershell -WindowStyle Hidden -ArgumentList "-NoProfile -Command Start-Sleep 2; Start-Process 'http://127.0.0.1:4173/control/'"
$env:NODE_ENV = "production"
& node --import tsx (Join-Path $Root "apps\server\src\index.ts")
if ($LASTEXITCODE -ne 0) { throw "서버가 멈췄습니다." }
