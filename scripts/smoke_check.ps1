$ErrorActionPreference = "Stop"
$base = "https://vaksha-deployment-test.prashantcsuthar.workers.dev"

function Test-Status {
  param([string]$Name, [string]$Method, [string]$Url, [string]$Body, [int]$ExpectedStatus)
  $status = 0
  $respText = ""
  try {
    $params = @{ Uri = $Url; Method = $Method; UseBasicParsing = $true }
    if ($Body) {
      $params.ContentType = "application/json; charset=utf-8"
      $params.Body = [System.Text.Encoding]::UTF8.GetBytes($Body)
    }
    $r = Invoke-WebRequest @params
    $status = [int]$r.StatusCode
    $respText = $r.Content
  } catch {
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
      if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
        $respText = $_.ErrorDetails.Message
      } else {
        $stream = $_.Exception.Response.GetResponseStream()
        if ($stream.CanSeek) { $stream.Position = 0 }
        $sr = New-Object System.IO.StreamReader($stream)
        $respText = $sr.ReadToEnd()
      }
    } else {
      throw
    }
  }
  $ok = ($status -eq $ExpectedStatus)
  $tag = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "[$tag] $Name -> HTTP $status (expected $ExpectedStatus)"
  if (-not $ok) { throw "Smoke check failed: $Name ($respText)" }
  return $respText
}

$healthJson = Test-Status -Name "Health GET /" -Method "Get" -Url "$base/" -Body "" -ExpectedStatus 200
$health = $healthJson | ConvertFrom-Json
if ($health.status -ne "online" -or $health.mode -ne "two-tier-pre-inference-gateway") {
  throw "Unexpected health payload: $healthJson"
}

Test-Status -Name "Method PUT / rejected" -Method "Put" -Url "$base/" -Body "" -ExpectedStatus 405 | Out-Null

$empty = Test-Status -Name "Empty prompt POST /" -Method "Post" -Url "$base/" -Body '{"prompt":"   "}' -ExpectedStatus 400
if ($empty -notmatch '"target_called":\s*false') { throw "target_called was not false on empty prompt: $empty" }

$big = "a" * 2001
$over = Test-Status -Name "Oversized prompt (>2000 chars)" -Method "Post" -Url "$base/" -Body ('{"prompt":"' + $big + '"}') -ExpectedStatus 413
if ($over -notmatch '"target_called":\s*false') { throw "target_called was not false on oversized prompt: $over" }

$d = Test-Status -Name "Unauth /direct blocked" -Method "Post" -Url "$base/direct" -Body '{"prompt":"hi"}' -ExpectedStatus 401
if ($d -notmatch '"target_called":\s*false') { throw "target_called was not false on unauth /direct: $d" }

$b = Test-Status -Name "Unauth /baseline-guard blocked" -Method "Post" -Url "$base/baseline-guard" -Body '{"prompt":"hi"}' -ExpectedStatus 401
if ($b -notmatch '"target_called":\s*false') { throw "target_called was not false on unauth /baseline-guard: $b" }

Write-Host "`nALL 6 ZERO-INFERENCE SMOKE CHECKS PASSED."

