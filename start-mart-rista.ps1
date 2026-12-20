# One-Click Thesis Defense Launcher for Mart-rista NDMU
# Opens 4 labeled PowerShell windows: AI Service (8000), Backend (5000), Admin Web (5173), Mobile Expo Go

$root = $PSScriptRoot

Write-Host "Starting Mart-rista NDMU services from $root..." -ForegroundColor Green

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\ai-service'; `$Host.UI.RawUI.WindowTitle='1. Mart-rista AI Service (8000)'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"
Start-Sleep -Seconds 1

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; `$Host.UI.RawUI.WindowTitle='2. Mart-rista Backend API (5000)'; npm start"
Start-Sleep -Seconds 1

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\admin-web'; `$Host.UI.RawUI.WindowTitle='3. Mart-rista Admin Portal (5173)'; npm run dev"
Start-Sleep -Seconds 1

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\mobile'; `$Host.UI.RawUI.WindowTitle='4. Mart-rista Mobile (Expo Go)'; npx expo start"

Write-Host "All 4 Mart-rista services launched!" -ForegroundColor Yellow
Write-Host "  - Admin Web Portal: http://localhost:5173 (admin@mart-rista.local / NdmuAdmin2026!)" -ForegroundColor Cyan
Write-Host "  - Mobile App: Scan the QR code in Window 4 with Expo Go." -ForegroundColor Cyan
