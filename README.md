# Train Maps Porto-Aveiro

Projeto React + Leaflet que mostra apenas linhas de comboio (dados OpenStreetMap via Overpass API) na região entre Porto e Aveiro.

## Requisitos
- Node.js 18+

## Executar
```bash
npm install
npm run dev
```

Abrir o URL mostrado no terminal (normalmente `http://localhost:5173`).

## Android (direto por CLI, sem Android Studio)
Este projeto esta preparado para Capacitor com `webDir=dist`, ou seja:
- o frontend fica dentro do APK;
- nao depende de servidor frontend externo;
- usa internet apenas para dados externos (Overpass/tiles).

### 1) Instalar dependencias
```bash
npm install
```

### 2) Gerar APK debug (instalavel)
```bash
npm run android:apk:debug
```

APK gerado em:
`android/app/build/outputs/apk/debug/app-debug.apk`

### 3) Configurar assinatura release (1a vez)
```bash
npm run android:setup-signing
```

### 4) Gerar APK release assinado
```bash
npm run android:apk:release
```

APK release:
`android/app/build/outputs/apk/release/app-release.apk`

### 5) Gerar AAB release (Play Store)
```bash
npm run android:aab:release
```

AAB release:
`android/app/build/outputs/bundle/release/app-release.aab`

### Troubleshooting (Java compiler)
Se aparecer erro de `JAVA_COMPILER`, instala JDK:
```bash
sudo apt update
sudo apt install openjdk-17-jdk
```

Os scripts deste projeto ja escolhem automaticamente um JDK valido (`JAVA_HOME`) quando encontram `javac`.
