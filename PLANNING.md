# Texugo Live Editor — Planejamento

## Visão Geral
Editor LaTeX local (alternativa ao Overleaf) que roda inteiramente em Docker.
O usuário seleciona uma pasta local, edita arquivos `.tex`, compila e visualiza o PDF em tempo real.

## Arquitetura

```
┌─────────────────────────────────────────────────────┐
│                    Docker Compose                    │
│                                                     │
│  ┌──────────────┐         ┌──────────────────────┐  │
│  │   Frontend    │  HTTP/  │      Backend         │  │
│  │   Next.js 15  │◄──────►│    FastAPI + Tectonic │  │
│  │   Port 3000   │   WS   │      Port 8000       │  │
│  └──────────────┘         └──────────────────────┘  │
│         │                          │                 │
│         │              ┌───────────┘                 │
│         ▼              ▼                             │
│    Browser UI    Volume Mount (pasta local)          │
└─────────────────────────────────────────────────────┘
```

## Tech Stack

| Camada       | Tecnologia                   | Justificativa                                          |
|-------------|------------------------------|--------------------------------------------------------|
| Frontend    | Next.js 15 (React 19)        | SSR, App Router, dev experience                        |
| Editor      | CodeMirror 6 + lang-latex    | Leve (~300KB), suporte nativo LaTeX, mobile-friendly   |
| PDF Viewer  | @react-pdf-viewer/core       | Modular, 20+ plugins, lazy loading                     |
| Backend     | FastAPI (Python 3.12)        | Async, WebSocket nativo, leve                          |
| Compilador  | Tectonic                     | 85% mais rápido que TeX Live, imagem ~75MB             |
| Container   | Docker Compose               | Dev e prod isolados                                    |

## Funcionalidades (MVP)

- [x] Planejamento inicial
- [ ] Selecionar pasta local (volume mount via Docker)
- [ ] File explorer com árvore de arquivos
- [ ] Editor LaTeX com syntax highlighting, autocomplete, snippets
- [ ] Compilação LaTeX → PDF via Tectonic
- [ ] Preview do PDF lado a lado com o editor
- [ ] Download/salvar PDF
- [ ] Hot reload no editor (salvar = recompilar)
- [ ] Dockerfiles de dev (hot reload) e prod (otimizado)
- [ ] Docker Compose de dev e prod

## Estrutura do Monorepo

```
texugo-live-editor/
├── PLANNING.md
├── docker-compose.yml          # produção
├── docker-compose.dev.yml      # desenvolvimento
├── .gitignore
├── frontend/
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   └── globals.css
│       ├── components/
│       │   ├── Editor.tsx
│       │   ├── PdfViewer.tsx
│       │   ├── FileExplorer.tsx
│       │   └── Toolbar.tsx
│       └── lib/
│           └── api.ts
├── backend/
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── routers/
│       │   ├── files.py
│       │   └── compile.py
│       └── services/
│           ├── compiler.py
│           └── file_manager.py
```

## Fluxo do Usuário

1. `docker compose up` → sobe frontend + backend
2. Abre `http://localhost:3000`
3. Vê a árvore de arquivos da pasta montada
4. Clica num `.tex` → abre no editor CodeMirror
5. Edita → salva (Ctrl+S ou auto-save)
6. Clica "Compilar" ou auto-compila
7. PDF aparece no painel ao lado
8. Pode baixar o PDF gerado

## Porta e Volumes

- Frontend: `localhost:3000`
- Backend: `localhost:8000`
- Volume: pasta local montada em `/workspace` no container backend
