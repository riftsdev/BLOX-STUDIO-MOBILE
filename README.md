# BLOX STUDIO MOBILE 0.2

Editor independente de cenas 3D com Luau WebAssembly. Não é um produto oficial da Roblox e não inclui sua engine. A prévia executa Luau com uma camada limitada de APIs; física, jogadores e publicação ainda não estão implementados.

## Builds
GitHub Actions → Build Blox Studio → Run workflow. Os artefatos de cada plataforma ficam na execução.
- Windows: instalador EXE x64, não assinado.
- Android: APK debug, assinado com chave de desenvolvimento.
- iOS: IPA de dispositivo, sem assinatura, exige AltStore ou outra assinatura compatível. A execução precisa ser validada em dispositivo.
- Web: index.html via GitHub Pages.

O build empacota Three.js e Luau localmente. Exportação de arquivos no WebView iOS/Android ainda precisa de teste. A integração de IA automática permanece pendente.
