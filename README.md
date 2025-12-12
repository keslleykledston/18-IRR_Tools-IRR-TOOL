# IRR Manager

Ferramenta fullstack para consulta, geração e auditoria de objetos IRR (Internet Routing Registry) com FastAPI, React + Tailwind e SQLite.

## Como executar

### Via Docker (recomendado)
```bash
cd 18-IRR_Tools/IRR-TOOL
./deploy.sh               # usa IRR_PORT=8081 por padrão
# API + frontend em http://localhost:8081 (UI em /app)
# Para mudar a porta: IRR_PORT=8085 ./deploy.sh
```

### Execução local
Backend:
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn irr_manager_backend:app --host 0.0.0.0 --port 8000 --reload
```

Frontend (Vite):
```bash
cd frontend
npm install
npm run dev -- --host --port 5173
# aponte VITE_API_BASE=http://localhost:8000 se precisar
```

## Arquitetura
- `irr_manager_backend.py`: API FastAPI com consultas WHOIS assíncronas, validações, geração de prefix-lists, expansão de AS-Set e histórico em SQLite (`data/irr_manager.db`).
- `frontend/`: app React 18 + Tailwind; componente principal em `irr-manager.jsx`.
- `Dockerfile`: build multi-stage (Node para o bundle, Python para a API). O bundle é servido pelo FastAPI em `/app`.

## Endpoints principais
- `GET /` healthcheck.
- `GET /irrs` lista IRRs suportados.
- `POST /query` e `GET /query/{termo}`: busca IRR (múltiplas fontes).
- `POST /validate` valida objeto RPSL.
- `POST /validate/prefix` valida prefixo IPv4/IPv6.
- `POST /validate/asn` valida ASN.
- `POST /generate/route`, `POST /generate/route6`, `POST /generate/as-set`.
- `GET /bgpq4/{as-set}` gera prefix-list (Cisco/Juniper/MikroTik/Huawei/BIRD).
- `GET /expand/{as-set}` expande AS-Set com profundidade controlada.
- `GET /history` e `POST /history` mantêm auditoria.
- `GET /export` exporta objetos de um ASN.
- `POST /compare` compara dois objetos.

## Variáveis de ambiente
- `DATABASE_URL` (default `sqlite:///./data/irr_manager.db`)
- `API_HOST`/`API_PORT` (usadas apenas se chamar uvicorn manualmente)
- `VITE_API_BASE` (frontend) se a API estiver em outro host/porta (no Docker não é necessário).

## Exemplos rápidos
```bash
curl "http://localhost:8000/query/AS64496?sources=TC,RADB"
curl -X POST "http://localhost:8000/validate/prefix" -H "Content-Type: application/json" -d '{"prefix":"2001:db8::/32"}'
curl "http://localhost:8000/bgpq4/AS-EXEMPLO?format=mikrotik&sources=TC"
curl "http://localhost:8000/expand/AS-EXEMPLO?max_depth=3"
```

## Notas
- WHOIS é feito via TCP porta 43 com timeout e leitura incremental.
- Parser suporta campos multi-valor, continuação (16 espaços) e ignora comentários.
- A UI usa tema escuro, badges por tipo/source, abas de Consulta, Criar/Editar e Histórico, geração de prefix-lists e expansão de AS-Set.

## Publicar no GitHub (manual)
- Crie o repositório `18-IRR_Tools/IRR-TOOL` na sua conta.
- Execute:
  ```bash
  git init
  git remote add origin git@github.com:<SEU_USUARIO>/18-IRR_Tools-IRR-TOOL.git
  git add .
  git commit -m "IRR Manager initial release"
  git push -u origin main
  ```
- Ajuste a URL conforme seu usuário/organização e branch padrão.
