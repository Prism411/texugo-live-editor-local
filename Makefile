.PHONY: dev prod down logs clean

# desenvolvimento com hot reload
dev:
	WORKSPACE_PATH=$(or $(WORKSPACE),$(PWD)/_workspace) \
	docker compose -f docker-compose.dev.yml up --build

# produção otimizada
prod:
	WORKSPACE_PATH=$(or $(WORKSPACE),$(PWD)/_workspace) \
	docker compose up --build

# parar containers
down:
	docker compose -f docker-compose.dev.yml down
	docker compose down

# ver logs
logs:
	docker compose -f docker-compose.dev.yml logs -f

# limpar imagens e volumes
clean:
	docker compose -f docker-compose.dev.yml down --rmi all --volumes
	docker compose down --rmi all --volumes
