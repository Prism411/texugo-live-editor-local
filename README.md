# Texugo Live Editor

Editor LaTeX local — alternativa ao Overleaf rodando inteiramente em Docker.

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Editor | CodeMirror 6 + codemirror-lang-latex |
| Frontend | Next.js 15, React 19, TypeScript |
| Backend | FastAPI (Python 3.12) |
| Compilador | Tectonic (TeX engine) |
| Container | Docker Compose |

## Início rápido

```bash
# clonar
git clone https://github.com/Prism411/texugo-live-editor.git
cd texugo-live-editor

# desenvolvimento (hot reload)
make dev

# ou com uma pasta customizada
WORKSPACE=~/meus-artigos make dev
```

Acesse `http://localhost:3000`

## Comandos

| Comando | Descrição |
|---------|-----------|
| `make dev` | sobe em modo desenvolvimento com hot reload |
| `make prod` | sobe em modo produção otimizado |
| `make down` | para todos os containers |
| `make logs` | acompanha logs em tempo real |
| `make clean` | remove imagens e volumes |

## Atalhos do editor

| Atalho | Ação |
|--------|------|
| `Ctrl+S` | salvar arquivo |
| `Ctrl+Enter` | salvar e compilar |
| `Ctrl+Z` | desfazer |
| `Ctrl+Shift+Z` | refazer |
| `Ctrl+F` | buscar |
| `Ctrl+H` | buscar e substituir |

## Arquitetura

```
browser → Next.js (3000) → FastAPI (8000) → Tectonic → PDF
                                ↕
                        volume mount local
```

Nenhuma instalação local de LaTeX é necessária.
Tudo roda dentro do Docker.
