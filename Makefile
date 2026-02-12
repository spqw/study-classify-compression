.PHONY: install build dev test classify help clean

help:
	@echo "study-classify-compression"
	@echo ""
	@echo "Commands:"
	@echo "  make install   - Install dependencies"
	@echo "  make build     - Build TypeScript to JavaScript"
	@echo "  make dev       - Run in development mode (ts-node)"
	@echo "  make test      - Run example classification demo"
	@echo "  make classify  - Classify current directory"
	@echo "  make clean     - Remove build artifacts and node_modules"
	@echo ""

install:
	npm install

build:
	npm run build

dev:
	npm run dev

test:
	npm run test

classify:
	npm run classify

clean:
	rm -rf node_modules dist .cache
	rm -f classification-results.json

.DEFAULT_GOAL := help
