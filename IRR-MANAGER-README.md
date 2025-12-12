# IRR Manager

**Ferramenta de Consulta e Edição de Objetos IRR**

Desenvolvido para K3G Solutions (AS270966)

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## 📋 Funcionalidades

### 1. Consulta Unificada
- Busca simultânea em múltiplos IRRs (TC, RADB, RIPE, LACNIC, ARIN, APNIC, AFRINIC, NTT, Level3)
- Filtro por tipo de objeto (route, route6, as-set, aut-num, filter-set, peering-set)
- Cache de consultas para melhor performance
- Parsing automático de objetos RPSL

### 2. Visualização Clara
- Interface moderna e responsiva
- Objetos organizados por tipo com badges coloridos
- Expansão/colapso de detalhes
- Cópia rápida para clipboard

### 3. Edição/Criação com Validação
- Templates para todos os tipos de objetos
- Validação em tempo real
- Preview antes de submeter
- Sugestões de melhores práticas

### 4. Geração de Prefix-Lists
- Estilo bgpq4
- Suporte para: Cisco, Juniper, MikroTik, Huawei, BIRD
- Expansão recursiva de AS-Sets
- IPv4 e IPv6

### 5. Histórico de Alterações
- Tracking completo de modificações
- Filtros por tipo, ação, source
- Exportação CSV
- Checksum para integridade

## 🚀 Instalação

### Pré-requisitos

- Python 3.9+
- Node.js 18+ (para frontend)
- SQLite3

### Backend (API)

```bash
# Clone o repositório
git clone https://github.com/k3g-solutions/irr-manager.git
cd irr-manager

# Crie ambiente virtual
python -m venv venv
source venv/bin/activate  # Linux/Mac
# ou
.\venv\Scripts\activate  # Windows

# Instale dependências
pip install fastapi uvicorn sqlalchemy pydantic aiohttp python-dotenv

# Execute a API
uvicorn irr_manager_backend:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend (React)

```bash
# Em outro terminal
cd frontend

# Instale dependências
npm install

# Execute em desenvolvimento
npm run dev
```

### Docker (Recomendado)

```bash
# Build e execute
docker-compose up -d

# Ou build manual
docker build -t irr-manager .
docker run -d -p 8000:8000 -p 3000:3000 irr-manager
```

## 📖 Uso da API

### Endpoints Principais

#### Consulta IRR
```bash
# GET rápido
curl "http://localhost:8000/query/AS270966?sources=TC,RADB"

# POST com filtros
curl -X POST "http://localhost:8000/query" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "AS270966",
    "sources": ["TC", "RADB", "LACNIC"],
    "object_type": "as-set"
  }'
```

#### Validação
```bash
# Validar prefixo
curl -X POST "http://localhost:8000/validate/prefix?prefix=192.168.1.0/24"

# Validar ASN
curl -X POST "http://localhost:8000/validate/asn?asn=AS270966"

# Validar objeto completo
curl -X POST "http://localhost:8000/validate?obj_type=route" \
  -d "route: 192.0.2.0/24
origin: AS270966
mnt-by: MAINT-AS270966
source: TC"
```

#### Gerar Prefix-List (estilo bgpq4)
```bash
# Cisco format
curl "http://localhost:8000/bgpq4/AS-K3G?format=cisco&sources=TC,RADB"

# MikroTik format
curl "http://localhost:8000/bgpq4/AS-K3G?format=mikrotik"

# Huawei format
curl "http://localhost:8000/bgpq4/AS-K3G?format=huawei"

# IPv6
curl "http://localhost:8000/bgpq4/AS-K3G?format=juniper&ipv6=true"
```

#### Expandir AS-Set
```bash
curl "http://localhost:8000/expand/AS-K3G?sources=TC,RADB&max_depth=3"
```

#### Gerar Objetos
```bash
# Criar route object
curl -X POST "http://localhost:8000/generate/route" \
  -H "Content-Type: application/json" \
  -d '{
    "route": "192.0.2.0/24",
    "descr": "K3G Solutions - Bloco Principal",
    "origin": "AS270966",
    "mnt-by": "MAINT-AS270966",
    "source": "TC"
  }'

# Criar AS-Set
curl -X POST "http://localhost:8000/generate/as-set" \
  -H "Content-Type: application/json" \
  -d '{
    "as-set": "AS-K3G",
    "descr": "K3G Solutions e clientes",
    "members": ["AS270966", "AS12345"],
    "mnt-by": "MAINT-AS270966",
    "source": "TC"
  }'
```

#### Histórico
```bash
# Listar histórico
curl "http://localhost:8000/history?limit=50"

# Filtrar por tipo
curl "http://localhost:8000/history?object_type=route&action=created"

# Adicionar ao histórico
curl -X POST "http://localhost:8000/history" \
  -d "object_type=route&object_key=192.0.2.0/24&action=created&source=TC&user=admin@k3g.com.br"
```

#### Exportar/Comparar
```bash
# Exportar todos os objetos de um ASN
curl "http://localhost:8000/export?asn=AS270966&sources=TC&format=json"

# Comparar dois objetos
curl -X POST "http://localhost:8000/compare" \
  -d "object1=route: 192.0.2.0/24
origin: AS270966
mnt-by: MAINT-OLD
source: TC" \
  -d "object2=route: 192.0.2.0/24
origin: AS270966
mnt-by: MAINT-NEW
source: TC"
```

## 🔧 Configuração

### Variáveis de Ambiente

```env
# .env
DATABASE_URL=sqlite:///./irr_manager.db
API_HOST=0.0.0.0
API_PORT=8000
CACHE_TTL=3600
LOG_LEVEL=INFO
```

### IRRs Suportados

| Código | Nome | Host | Região |
|--------|------|------|--------|
| TC | Registro.br | whois.registro.br | Brasil |
| RADB | RADB | whois.radb.net | Global |
| RIPE | RIPE NCC | whois.ripe.net | Europa |
| LACNIC | LACNIC | whois.lacnic.net | LATAM |
| ARIN | ARIN | whois.arin.net | América do Norte |
| APNIC | APNIC | whois.apnic.net | Ásia-Pacífico |
| AFRINIC | AFRINIC | whois.afrinic.net | África |
| NTTCOM | NTT | rr.ntt.net | Global |
| LEVEL3 | Level3 | rr.level3.net | Global |

## 📁 Estrutura de Objetos IRR

### Route Object
```
route:          192.0.2.0/24
descr:          K3G Solutions - Bloco Principal
origin:         AS270966
mnt-by:         MAINT-AS270966
notify:         noc@k3g.com.br
source:         TC
```

### Route6 Object
```
route6:         2001:db8::/32
descr:          K3G Solutions - IPv6
origin:         AS270966
mnt-by:         MAINT-AS270966
source:         TC
```

### AS-Set Object
```
as-set:         AS-K3G
descr:          K3G Solutions e clientes de transito
members:        AS270966
members:        AS12345
members:        AS-CLIENTE
tech-c:         NOC-K3G
admin-c:        ADM-K3G
mnt-by:         MAINT-AS270966
source:         TC
```

### Aut-Num Object
```
aut-num:        AS270966
as-name:        K3G-AS
descr:          K3G Solutions Telecomunicacoes
import:         from AS-ANY accept ANY
export:         to AS-ANY announce AS-K3G
admin-c:        ADM-K3G
tech-c:         NOC-K3G
mnt-by:         MAINT-AS270966
source:         TC
```

## 🔐 Integração com LACNIC

Para editar objetos no LACNIC, você precisará:

1. **Credenciais LACNIC**: Login no portal LACNIC
2. **Certificado Digital**: Para autenticação segura
3. **Maintainer autorizado**: mnt-by válido

### Configurar credenciais

```env
LACNIC_USERNAME=seu_usuario
LACNIC_PASSWORD=sua_senha
LACNIC_MNT_BY=MAINT-AS270966
```

## 📊 Fluxo de Trabalho Recomendado

```
1. CONSULTA
   └── Buscar objeto existente em múltiplos IRRs
   
2. VALIDAÇÃO
   └── Verificar se há inconsistências entre bases
   
3. CRIAÇÃO/EDIÇÃO
   └── Usar templates com validação em tempo real
   
4. PREVIEW
   └── Revisar objeto antes de submeter
   
5. SUBMIT
   └── Enviar para o IRR (TC via email/portal)
   
6. HISTÓRICO
   └── Registrar alteração para auditoria
```

## 🛠 Desenvolvimento

### Estrutura do Projeto

```
irr-manager/
├── backend/
│   ├── irr_manager_backend.py    # API FastAPI
│   ├── requirements.txt
│   └── tests/
├── frontend/
│   ├── src/
│   │   └── irr-manager.jsx       # Componente React
│   ├── package.json
│   └── vite.config.js
├── docker/
│   ├── Dockerfile
│   └── docker-compose.yml
├── docs/
│   └── api.md
├── README.md
└── LICENSE
```

### Testes

```bash
# Backend
pytest backend/tests/

# Frontend
npm test
```

## 📝 Changelog

### v1.0.0 (2025-01)
- Consulta unificada em múltiplos IRRs
- Validação de objetos IRR
- Geração de prefix-lists (Cisco, Juniper, MikroTik, Huawei, BIRD)
- Interface React moderna
- Histórico de alterações
- Expansão recursiva de AS-Sets

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch (`git checkout -b feature/nova-funcionalidade`)
3. Commit suas mudanças (`git commit -am 'Adiciona nova funcionalidade'`)
4. Push para a branch (`git push origin feature/nova-funcionalidade`)
5. Abra um Pull Request

## 📄 Licença

MIT License - veja [LICENSE](LICENSE) para detalhes.

## 👥 Contato

**K3G Solutions**
- Website: https://k3g.com.br
- Email: noc@k3g.com.br
- ASN: AS270966

---

Desenvolvido com ❤️ por K3G Solutions
