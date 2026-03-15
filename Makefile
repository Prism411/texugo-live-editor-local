.PHONY: dev prod down logs clean test test-backend test-frontend

# ── desenvolvimento com hot reload ──
dev:
	WORKSPACE_PATH=$(or $(WORKSPACE),$(PWD)/_workspace) \
	docker compose -f docker-compose.dev.yml up --build

# ── produção otimizada ──
prod:
	WORKSPACE_PATH=$(or $(WORKSPACE),$(PWD)/_workspace) \
	docker compose up --build

# ── parar containers (dev ou prod, o que estiver rodando) ──
down:
	-docker compose -f docker-compose.dev.yml down 2>/dev/null
	-docker compose down 2>/dev/null

# ── logs (segue o que estiver rodando) ──
logs:
	@if docker compose -f docker-compose.dev.yml ps -q 2>/dev/null | grep -q .; then \
		docker compose -f docker-compose.dev.yml logs -f; \
	else \
		docker compose logs -f; \
	fi

# ── testes ──
test: test-backend test-frontend

test-backend:
	cd backend && python3 -m pytest tests/ -v --tb=short

test-frontend:
	cd frontend && npx vitest run

# ── limpar imagens e volumes ──
clean:
	-docker compose -f docker-compose.dev.yml down --rmi all --volumes 2>/dev/null
	-docker compose down --rmi all --volumes 2>/dev/null
