"""
IRR Manager Backend - API para consulta e gerenciamento de objetos IRR
K3G Solutions (AS270966)

Funcionalidades:
- Consulta em múltiplos IRRs simultaneamente (TC, RADB, RIPE, LACNIC, etc.)
- Validação de objetos IRR
- Histórico de alterações (SQLite)
- Geração de prefix-lists para múltiplos vendors
- Expansão recursiva de AS-Sets

Requisitos:
pip install fastapi uvicorn aiohttp sqlalchemy pydantic python-dotenv

Executar:
uvicorn irr_manager_backend:app --reload --host 0.0.0.0 --port 8000
"""

import asyncio
import hashlib
import ipaddress
import os
import re
from contextlib import asynccontextmanager
from datetime import datetime
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Body, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import JSON, Column, DateTime, Integer, String, Text, create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker


# ============================================================================
# Configuração
# ============================================================================

IRR_SERVERS = {
    "TC": {"host": "whois.registro.br", "port": 43, "name": "TC (Registro.br)", "color": "#00A86B"},
    "RADB": {"host": "whois.radb.net", "port": 43, "name": "RADB", "color": "#3B82F6"},
    "RIPE": {"host": "whois.ripe.net", "port": 43, "name": "RIPE NCC", "color": "#8B5CF6"},
    "LACNIC": {"host": "whois.lacnic.net", "port": 43, "name": "LACNIC", "color": "#F59E0B"},
    "ARIN": {"host": "whois.arin.net", "port": 43, "name": "ARIN", "color": "#EF4444"},
    "APNIC": {"host": "whois.apnic.net", "port": 43, "name": "APNIC", "color": "#10B981"},
    "AFRINIC": {"host": "whois.afrinic.net", "port": 43, "name": "AFRINIC", "color": "#EC4899"},
    "NTTCOM": {"host": "rr.ntt.net", "port": 43, "name": "NTT", "color": "#6366F1"},
    "LEVEL3": {"host": "rr.level3.net", "port": 43, "name": "Level3", "color": "#14B8A6"},
    "ALTDB": {"host": "whois.altdb.net", "port": 43, "name": "ALTDB", "color": "#06b6d4"},
}

# Database
BASE_DIR = Path(__file__).resolve().parent
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./data/irr_manager.db")

# Garantir diretório do SQLite
if DATABASE_URL.startswith("sqlite:///"):
    db_file = DATABASE_URL.replace("sqlite:///", "")
    db_path = Path(db_file)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    connect_args = {"check_same_thread": False}
else:
    connect_args = {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ============================================================================
# Database Models
# ============================================================================

class IRRHistory(Base):
    __tablename__ = "irr_history"
    
    id = Column(Integer, primary_key=True, index=True)
    object_type = Column(String(50), index=True)
    object_key = Column(String(255), index=True)
    action = Column(String(20))
    source = Column(String(20))
    user = Column(String(255))
    content_before = Column(Text, nullable=True)
    content_after = Column(Text, nullable=True)
    changes = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    checksum = Column(String(64))


class IRRCache(Base):
    __tablename__ = "irr_cache"
    
    id = Column(Integer, primary_key=True, index=True)
    query = Column(String(255), index=True)
    source = Column(String(20), index=True)
    result = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime)


Base.metadata.create_all(bind=engine)


# ============================================================================
# Pydantic Schemas
# ============================================================================

class ObjectType(str, Enum):
    ROUTE = "route"
    ROUTE6 = "route6"
    AS_SET = "as-set"
    AUT_NUM = "aut-num"
    FILTER_SET = "filter-set"
    PEERING_SET = "peering-set"
    ROUTE_SET = "route-set"
    MNTNER = "mntner"


class IRRQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=255)
    sources: List[str] = Field(default=["TC"])
    object_type: Optional[ObjectType] = None
    
    @field_validator('sources')
    @classmethod
    def validate_sources(cls, v):
        invalid = [s for s in v if s not in IRR_SERVERS]
        if invalid:
            raise ValueError(f"IRRs inválidos: {invalid}")
        return v


class IRRObject(BaseModel):
    type: str
    key: str
    source: str
    raw: str
    parsed: Optional[Dict[str, Any]] = None
    last_modified: Optional[str] = None


class IRRQueryResponse(BaseModel):
    query: str
    sources_queried: List[str]
    results: List[IRRObject]
    total: int
    duration_ms: float
    errors: Optional[Dict[str, str]] = None


class ValidationResult(BaseModel):
    valid: bool
    errors: List[str] = []
    warnings: List[str] = []
    suggestions: List[str] = []


class RouteObjectCreate(BaseModel):
    route: str
    descr: str
    origin: str
    mnt_by: str = Field(alias="mnt-by")
    notify: Optional[str] = None
    remarks: Optional[List[str]] = None
    source: str = "TC"
    
    class Config:
        populate_by_name = True


class Route6ObjectCreate(BaseModel):
    route6: str
    descr: str
    origin: str
    mnt_by: str = Field(alias="mnt-by")
    notify: Optional[str] = None
    remarks: Optional[List[str]] = None
    source: str = "TC"

    class Config:
        populate_by_name = True


class ASSetObjectCreate(BaseModel):
    as_set: str = Field(alias="as-set")
    descr: str
    members: List[str]
    tech_c: Optional[str] = Field(None, alias="tech-c")
    admin_c: Optional[str] = Field(None, alias="admin-c")
    mnt_by: str = Field(alias="mnt-by")
    notify: Optional[str] = None
    source: str = "TC"
    
    class Config:
        populate_by_name = True


class ValidationRequest(BaseModel):
    obj_type: ObjectType = Field(alias="obj_type")
    content: str


class PrefixValidationRequest(BaseModel):
    prefix: str


class ASNValidationRequest(BaseModel):
    asn: str


class HistoryCreate(BaseModel):
    object_type: str
    object_key: str
    action: str
    source: str
    user: str
    content_before: Optional[str] = None
    content_after: Optional[str] = None
    changes: Optional[List[str]] = None


# ============================================================================
# WHOIS Query Functions
# ============================================================================

async def whois_query(host: str, port: int, query: str, timeout: float = 10.0) -> str:
    """Realiza consulta WHOIS assíncrona"""
    try:
        reader, writer = await asyncio.wait_for(
            asyncio.open_connection(host, port),
            timeout=timeout
        )
        
        writer.write(f"{query}\r\n".encode())
        await writer.drain()
        
        response = b""
        while True:
            try:
                chunk = await asyncio.wait_for(reader.read(4096), timeout=5.0)
                if not chunk:
                    break
                response += chunk
            except asyncio.TimeoutError:
                break
        
        writer.close()
        await writer.wait_closed()
        
        return response.decode('utf-8', errors='replace')
        
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail=f"Timeout conectando a {host}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro WHOIS: {str(e)}")


def parse_irr_object(raw: str) -> Dict[str, Any]:
    """Parseia objeto IRR RPSL para dicionário"""
    result = {}
    current_field = None
    
    multi_value_fields = [
        'members', 'member-of', 'import', 'export',
        'mp-import', 'mp-export', 'remarks', 'notify',
        'descr', 'admin-c', 'tech-c', 'peering', 'filter'
    ]
    
    for line in raw.split('\n'):
        if line.startswith('%') or line.startswith('#') or not line.strip():
            continue
        
        match = re.match(r'^([\w-]+):\s*(.*)$', line)
        if match:
            field_name = match.group(1).lower()
            field_value = match.group(2).strip()
            
            if field_name in multi_value_fields:
                if field_name not in result:
                    result[field_name] = []
                result[field_name].append(field_value)
            else:
                result[field_name] = field_value
            
            current_field = field_name
        elif current_field and line.startswith(' ' * 16):
            continuation = line.strip()
            if isinstance(result.get(current_field), list):
                result[current_field][-1] += ' ' + continuation
            elif current_field in result:
                result[current_field] += ' ' + continuation
    
    return result


def extract_objects(whois_response: str, source: str) -> List[IRRObject]:
    """Extrai objetos IRR da resposta WHOIS"""
    objects = []
    current_object = []
    
    object_types = [
        'route', 'route6', 'as-set', 'aut-num', 'filter-set', 
        'peering-set', 'route-set', 'inet-rtr', 'mntner', 'person', 'role'
    ]
    
    for line in whois_response.split('\n'):
        line = line.rstrip()
        
        if line.startswith('%') or line.startswith('#'):
            continue
        
        if not line:
            if current_object:
                raw = '\n'.join(current_object)
                parsed = parse_irr_object(raw)
                
                obj_type = None
                obj_key = None
                
                for ot in object_types:
                    if ot in parsed:
                        obj_type = ot
                        obj_key = parsed[ot]
                        break
                
                if obj_type and obj_key:
                    objects.append(IRRObject(
                        type=obj_type,
                        key=obj_key,
                        source=source,
                        raw=raw,
                        parsed=parsed,
                        last_modified=parsed.get('last-modified')
                    ))
                
                current_object = []
        else:
            current_object.append(line)
    
    if current_object:
        raw = '\n'.join(current_object)
        parsed = parse_irr_object(raw)
        
        for ot in object_types:
            if ot in parsed:
                objects.append(IRRObject(
                    type=ot,
                    key=parsed[ot],
                    source=source,
                    raw=raw,
                    parsed=parsed,
                    last_modified=parsed.get('last-modified')
                ))
                break
    
    return objects


async def query_single_irr(source: str, query: str) -> Dict[str, Any]:
    """Consulta um único IRR"""
    server = IRR_SERVERS.get(source)
    if not server:
        return {"source": source, "error": f"IRR desconhecido: {source}"}
    
    try:
        if source == "RIPE":
            full_query = f"-r -T route,route6,as-set,aut-num {query}"
        elif source == "RADB":
            full_query = f"-i origin {query}" if query.upper().startswith("AS") else query
        else:
            full_query = query
        
        response = await whois_query(server["host"], server["port"], full_query)
        objects = extract_objects(response, source)
        
        return {
            "source": source,
            "objects": objects,
            "raw_response": response[:5000] if len(response) > 5000 else response
        }
        
    except Exception as e:
        return {"source": source, "error": str(e)}


# ============================================================================
# Validation Functions
# ============================================================================

def validate_prefix_v4(prefix: str) -> ValidationResult:
    """Valida prefixo IPv4"""
    errors = []
    warnings = []
    suggestions = []

    try:
        network = ipaddress.IPv4Network(prefix, strict=False)
        mask = network.prefixlen

        if mask < 8 or mask > 32:
            errors.append(f"Máscara inválida: /{mask}. Deve estar entre /8 e /32")
        elif mask < 16:
            warnings.append(f"Prefixo muito grande (/{mask}). Pode ser filtrado")

        if network.is_private:
            warnings.append("Prefixo privado (RFC1918)")
        if network.is_multicast or network.is_reserved or network.is_loopback:
            errors.append("Prefixo multicast/reservado")

    except Exception as e:
        errors.append(f"Erro ao validar: {str(e)}")

    return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=warnings, suggestions=suggestions)


def validate_prefix_v6(prefix: str) -> ValidationResult:
    """Valida prefixo IPv6"""
    errors = []
    warnings = []

    try:
        network = ipaddress.IPv6Network(prefix, strict=False)
        mask = network.prefixlen

        if mask < 16 or mask > 128:
            errors.append(f"Máscara inválida: /{mask}. Deve estar entre /16 e /128")
        elif mask < 32:
            warnings.append(f"Prefixo muito grande (/{mask}). Revise a agregação")

        if network.is_private:
            warnings.append("Prefixo ULA/Link-local")
        if network.is_multicast or network.is_reserved or network.is_loopback:
            errors.append("Prefixo multicast/reservado")

    except Exception as e:
        errors.append(f"Erro ao validar: {str(e)}")

    return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=warnings)


def validate_prefix(prefix: str) -> ValidationResult:
    """Chama validação correta de acordo com o formato"""
    if ":" in prefix:
        return validate_prefix_v6(prefix)
    return validate_prefix_v4(prefix)


def validate_asn(asn: str) -> ValidationResult:
    """Valida ASN"""
    errors = []
    warnings = []
    
    if not asn.upper().startswith("AS"):
        errors.append("ASN deve começar com 'AS'")
        return ValidationResult(valid=False, errors=errors)
    
    try:
        num = int(asn[2:])
        
        if num < 1:
            errors.append("Número do AS deve ser positivo")
        elif 64512 <= num <= 65534:
            warnings.append("ASN privado 16-bit (64512-65534)")
        elif num == 65535:
            errors.append("AS65535 é reservado")
        elif 4200000000 <= num <= 4294967294:
            warnings.append("ASN privado 32-bit")
        elif num > 4294967294:
            errors.append("Número do AS excede o máximo")
            
    except ValueError:
        errors.append("Número do AS inválido")
    
    return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=warnings)


def validate_as_set_name(name: str) -> ValidationResult:
    """Valida nome de AS-Set"""
    errors = []
    warnings = []
    
    if not name.upper().startswith("AS-"):
        errors.append("AS-Set deve começar com 'AS-'")
    
    if len(name) > 80:
        warnings.append("Nome muito longo (máx recomendado: 80 chars)")
    
    if not re.match(r'^AS-[A-Z0-9_-]+$', name.upper()):
        errors.append("Caracteres inválidos no nome")
    
    return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=warnings)


def validate_irr_object(obj_type: str, content: str) -> ValidationResult:
    """Valida objeto IRR completo"""
    errors = []
    warnings = []
    suggestions = []
    
    parsed = parse_irr_object(content)
    
    required_fields = {
        'route': ['route', 'origin', 'mnt-by', 'source'],
        'route6': ['route6', 'origin', 'mnt-by', 'source'],
        'as-set': ['as-set', 'descr', 'members', 'mnt-by', 'source'],
        'aut-num': ['aut-num', 'as-name', 'mnt-by', 'source'],
    }
    
    required = required_fields.get(obj_type, [])
    for field in required:
        if field not in parsed:
            errors.append(f"Campo obrigatório ausente: {field}")
    
    if 'route' in parsed:
        result = validate_prefix_v4(parsed['route'])
        errors.extend(result.errors)
        warnings.extend(result.warnings)

    if 'route6' in parsed:
        result = validate_prefix_v6(parsed['route6'])
        errors.extend(result.errors)
        warnings.extend(result.warnings)
    
    if 'origin' in parsed:
        result = validate_asn(parsed['origin'])
        errors.extend(result.errors)
        warnings.extend(result.warnings)
    
    if 'as-set' in parsed:
        result = validate_as_set_name(parsed['as-set'])
        errors.extend(result.errors)
        warnings.extend(result.warnings)
    
    if 'descr' not in parsed:
        suggestions.append("Adicione 'descr' para melhor documentação")
    
    if 'notify' not in parsed:
        suggestions.append("Considere adicionar 'notify' para notificações")
    
    return ValidationResult(valid=len(errors) == 0, errors=errors, warnings=warnings, suggestions=suggestions)


# ============================================================================
# Object Generation Functions
# ============================================================================

def generate_irr_object(obj_type: str, data: Dict[str, Any]) -> str:
    """Gera texto de objeto IRR"""
    field_order = {
        'route': ['route', 'descr', 'origin', 'member-of', 'remarks', 'notify', 'mnt-by', 'source'],
        'route6': ['route6', 'descr', 'origin', 'member-of', 'remarks', 'notify', 'mnt-by', 'source'],
        'as-set': ['as-set', 'descr', 'members', 'remarks', 'tech-c', 'admin-c', 'notify', 'mnt-by', 'source'],
        'aut-num': ['aut-num', 'as-name', 'descr', 'import', 'export', 'mp-import', 'mp-export', 
                    'remarks', 'admin-c', 'tech-c', 'notify', 'mnt-by', 'source'],
    }
    
    order = field_order.get(obj_type, list(data.keys()))
    lines = []
    
    for field in order:
        if field in data:
            value = data[field]
            if isinstance(value, list):
                for v in value:
                    lines.append(f"{field}:".ljust(16) + str(v))
            else:
                lines.append(f"{field}:".ljust(16) + str(value))
    
    for field, value in data.items():
        if field not in order:
            if isinstance(value, list):
                for v in value:
                    lines.append(f"{field}:".ljust(16) + str(v))
            else:
                lines.append(f"{field}:".ljust(16) + str(value))
    
    return '\n'.join(lines)


# ============================================================================
# Prefix-List Generation
# ============================================================================

def generate_cisco_prefix_list(name: str, prefixes: List[str], ipv6: bool = False) -> str:
    """Cisco IOS prefix-list"""
    if not prefixes:
        return f"! No prefixes found for {name}"
    
    lines = [f"! Prefix list: {name}", f"! Total: {len(prefixes)}", "!"]
    af = "ipv6" if ipv6 else "ip"
    
    for i, prefix in enumerate(sorted(set(prefixes)), 1):
        lines.append(f"{af} prefix-list {name} seq {i*10} permit {prefix}")
    
    return "\n".join(lines)


def generate_juniper_prefix_list(name: str, prefixes: List[str], ipv6: bool = False) -> str:
    """Juniper prefix-list"""
    if not prefixes:
        return f"/* No prefixes for {name} */"
    
    lines = [
        f"/* Prefix list: {name} - Total: {len(prefixes)} */",
        "policy-options {",
        f"    prefix-list {name} {{"
    ]
    
    for prefix in sorted(set(prefixes)):
        lines.append(f"        {prefix};")
    
    lines.extend(["    }", "}"])
    return "\n".join(lines)


def generate_mikrotik_prefix_list(name: str, prefixes: List[str]) -> str:
    """MikroTik address-list"""
    if not prefixes:
        return f"# No prefixes for {name}"
    
    lines = [f"# Address list: {name}", f"# Total: {len(prefixes)}", "/ip firewall address-list"]
    
    for prefix in sorted(set(prefixes)):
        lines.append(f"add address={prefix} list={name}")
    
    return "\n".join(lines)


def generate_huawei_prefix_list(name: str, prefixes: List[str], ipv6: bool = False) -> str:
    """Huawei VRP ip-prefix"""
    if not prefixes:
        return f"# No prefixes for {name}"
    
    lines = [f"# Prefix list: {name}", f"# Total: {len(prefixes)}", "#"]
    cmd = "ip ipv6-prefix" if ipv6 else "ip ip-prefix"
    
    for i, prefix in enumerate(sorted(set(prefixes)), 1):
        lines.append(f"{cmd} {name} index {i*10} permit {prefix}")
    
    return "\n".join(lines)


def generate_bird_prefix_list(name: str, prefixes: List[str], ipv6: bool = False) -> str:
    """BIRD prefix set"""
    if not prefixes:
        return f"# No prefixes for {name}"
    
    lines = [f"# Prefix set: {name}", f"# Total: {len(prefixes)}", f"define {name} = ["]
    
    sorted_prefixes = sorted(set(prefixes))
    for i, prefix in enumerate(sorted_prefixes):
        comma = "," if i < len(sorted_prefixes) - 1 else ""
        lines.append(f"    {prefix}{comma}")
    
    lines.append("];")
    return "\n".join(lines)


async def expand_as_set_members(as_set: str, source_list: List[str], max_depth: int = 3) -> Dict[str, Any]:
    """Expande AS-Set e retorna ASNs e sets visitados"""
    visited: set[str] = set()
    all_asns: set[str] = set()

    async def expand_recursive(name: str, depth: int) -> None:
        if depth > max_depth or name in visited:
            return

        visited.add(name)
        request = IRRQueryRequest(query=name, sources=source_list, object_type=ObjectType.AS_SET)
        result = await query_irr(request)

        for obj in result.results:
            if obj.parsed and "members" in obj.parsed:
                members = obj.parsed["members"]
                if isinstance(members, str):
                    members = [members]

                for member in members:
                    member = member.strip().upper()
                    if member.startswith("AS-"):
                        await expand_recursive(member, depth + 1)
                    elif member.startswith("AS"):
                        all_asns.add(member)

    await expand_recursive(as_set.upper(), 0)

    return {
        "asns": all_asns,
        "asns_sorted": sorted(
            all_asns, key=lambda x: int(x[2:]) if x[2:].isdigit() else 0
        ),
        "visited": sorted(visited),
    }


# ============================================================================
# FastAPI App
# ============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🚀 IRR Manager API starting...")
    yield
    print("👋 IRR Manager API shutting down...")


app = FastAPI(
    title="IRR Manager API",
    description="API para consulta e gerenciamento de objetos IRR - K3G Solutions",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/app", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")

# ============================================================================
# API Endpoints
# ============================================================================

@app.get("/")
async def root():
    return {
        "service": "IRR Manager API",
        "version": "1.0.0",
        "status": "healthy",
        "irrs_available": list(IRR_SERVERS.keys())
    }


@app.get("/irrs")
async def list_irrs():
    return {"irrs": [{"code": code, **info} for code, info in IRR_SERVERS.items()]}


@app.post("/query", response_model=IRRQueryResponse)
async def query_irr(request: IRRQueryRequest):
    """Consulta objetos IRR em múltiplas fontes"""
    import time
    start_time = time.time()
    
    tasks = [query_single_irr(source, request.query) for source in request.sources]
    results = await asyncio.gather(*tasks)
    
    all_objects = []
    errors = {}
    
    for result in results:
        if "error" in result:
            errors[result["source"]] = result["error"]
        elif "objects" in result:
            objects = result["objects"]
            if request.object_type:
                objects = [o for o in objects if o.type == request.object_type.value]
            all_objects.extend(objects)
    
    duration = (time.time() - start_time) * 1000
    
    return IRRQueryResponse(
        query=request.query,
        sources_queried=request.sources,
        results=all_objects,
        total=len(all_objects),
        duration_ms=round(duration, 2),
        errors=errors if errors else None
    )


@app.get("/query/{query}")
async def quick_query(
    query: str,
    sources: str = Query(default="TC,RADB,LACNIC")
):
    """Consulta rápida via GET"""
    source_list = [s.strip().upper() for s in sources.split(",")]
    request = IRRQueryRequest(query=query, sources=source_list)
    return await query_irr(request)


@app.post("/validate")
async def validate_object(payload: ValidationRequest):
    """Valida objeto IRR"""
    return validate_irr_object(payload.obj_type.value, payload.content)


@app.post("/validate/prefix")
async def validate_prefix_endpoint(body: PrefixValidationRequest):
    return validate_prefix(body.prefix)


@app.post("/validate/asn")
async def validate_asn_endpoint(body: ASNValidationRequest):
    return validate_asn(body.asn)


@app.post("/generate/route")
async def generate_route(obj: RouteObjectCreate):
    """Gera objeto route"""
    data = obj.model_dump(by_alias=True, exclude_none=True)
    content = generate_irr_object('route', data)
    validation = validate_irr_object('route', content)
    return {"content": content, "validation": validation}


@app.post("/generate/route6")
async def generate_route6(obj: Route6ObjectCreate):
    """Gera objeto route6"""
    data = obj.model_dump(by_alias=True, exclude_none=True)
    content = generate_irr_object('route6', data)
    validation = validate_irr_object('route6', content)
    return {"content": content, "validation": validation}


@app.post("/generate/as-set")
async def generate_as_set(obj: ASSetObjectCreate):
    """Gera objeto as-set"""
    data = obj.model_dump(by_alias=True, exclude_none=True)
    content = generate_irr_object('as-set', data)
    validation = validate_irr_object('as-set', content)
    return {"content": content, "validation": validation}


@app.get("/bgpq4/{as_set}")
async def generate_bgpq4_style(
    as_set: str,
    format: str = Query(default="cisco"),
    ipv6: bool = Query(default=False),
    sources: str = Query(default="TC,RADB"),
    max_depth: int = Query(default=3, le=5)
):
    """Gera prefix-list estilo bgpq4"""
    source_list = [s.strip().upper() for s in sources.split(",")]
    expanded = await expand_as_set_members(as_set.upper(), source_list, max_depth=max_depth)
    asns = expanded["asns"]

    all_prefixes = []
    prefix_type = ObjectType.ROUTE6 if ipv6 else ObjectType.ROUTE
    for asn in asns:
        prefix_request = IRRQueryRequest(query=asn, sources=source_list, object_type=prefix_type)
        prefix_result = await query_irr(prefix_request)

        for obj in prefix_result.results:
            if obj.parsed:
                prefix = obj.parsed.get('route6' if ipv6 else 'route')
                if prefix:
                    all_prefixes.append(prefix)

    name = f"PREFIX-{as_set.upper().replace('-', '_')}"
    
    generators = {
        "cisco": generate_cisco_prefix_list,
        "juniper": generate_juniper_prefix_list,
        "mikrotik": generate_mikrotik_prefix_list,
        "huawei": generate_huawei_prefix_list,
        "bird": generate_bird_prefix_list,
    }
    
    generator = generators.get(format, generate_cisco_prefix_list)

    if format == "mikrotik":
        config = generator(name, all_prefixes)
    else:
        config = generator(name, all_prefixes, ipv6)

    return {
        "as_set": as_set,
        "asns_found": list(asns),
        "prefixes_count": len(all_prefixes),
        "prefixes": all_prefixes,
        "format": format,
        "config": config,
        "visited": expanded["visited"]
    }


@app.get("/expand/{as_set}")
async def expand_as_set(
    as_set: str,
    sources: str = Query(default="TC,RADB"),
    max_depth: int = Query(default=3, le=5)
):
    """Expande AS-Set recursivamente"""
    source_list = [s.strip().upper() for s in sources.split(",")]
    expanded = await expand_as_set_members(as_set.upper(), source_list, max_depth=max_depth)

    return {
        "as_set": as_set,
        "expanded_asns": expanded["asns_sorted"],
        "total_asns": len(expanded["asns"]),
        "as_sets_visited": expanded["visited"],
    }


@app.get("/history")
async def get_history(
    object_type: Optional[str] = None,
    object_key: Optional[str] = None,
    source: Optional[str] = None,
    action: Optional[str] = None,
    limit: int = Query(default=50, le=200)
):
    """Retorna histórico de alterações"""
    db = SessionLocal()
    try:
        query = db.query(IRRHistory)
        
        if object_type:
            query = query.filter(IRRHistory.object_type == object_type)
        if object_key:
            query = query.filter(IRRHistory.object_key.contains(object_key))
        if source:
            query = query.filter(IRRHistory.source == source)
        if action:
            query = query.filter(IRRHistory.action == action)
        
        results = query.order_by(IRRHistory.created_at.desc()).limit(limit).all()
        
        return {
            "history": [
                {
                    "id": r.id,
                    "object_type": r.object_type,
                    "object_key": r.object_key,
                    "action": r.action,
                    "source": r.source,
                    "user": r.user,
                    "created_at": r.created_at.isoformat(),
                    "changes": r.changes
                }
                for r in results
            ],
            "total": len(results)
        }
    finally:
        db.close()


@app.post("/history")
async def add_history(
    entry: HistoryCreate
):
    """Adiciona entrada ao histórico"""
    db = SessionLocal()
    try:
        checksum = hashlib.sha256((entry.content_after or entry.content_before or "").encode()).hexdigest()

        row = IRRHistory(
            object_type=entry.object_type,
            object_key=entry.object_key,
            action=entry.action,
            source=entry.source,
            user=entry.user,
            content_before=entry.content_before,
            content_after=entry.content_after,
            changes=entry.changes,
            checksum=checksum
        )

        db.add(row)
        db.commit()
        db.refresh(row)

        return {"id": row.id, "created_at": row.created_at.isoformat()}
    finally:
        db.close()


@app.get("/export")
async def export_objects(
    asn: str,
    sources: str = Query(default="TC"),
    format: str = Query(default="text")
):
    """Exporta todos os objetos de um ASN"""
    source_list = [s.strip().upper() for s in sources.split(",")]
    
    all_objects = []
    for obj_type in [ObjectType.AUT_NUM, ObjectType.AS_SET, ObjectType.ROUTE, ObjectType.ROUTE6]:
        request = IRRQueryRequest(query=asn, sources=source_list, object_type=obj_type)
        result = await query_irr(request)
        all_objects.extend(result.results)
    
    if format == "json":
        return {
            "asn": asn,
            "sources": source_list,
            "objects": [obj.model_dump() for obj in all_objects],
            "total": len(all_objects)
        }
    else:
        text_output = [
            f"# IRR Export for {asn}",
            f"# Sources: {', '.join(source_list)}",
            f"# Total: {len(all_objects)}",
            f"# Generated: {datetime.utcnow().isoformat()}",
            ""
        ]
        
        for obj in all_objects:
            text_output.append(f"# === {obj.type}: {obj.key} ({obj.source}) ===")
            text_output.append(obj.raw)
            text_output.append("")
        
        return {
            "asn": asn,
            "format": "text",
            "content": "\n".join(text_output),
            "total": len(all_objects)
        }


@app.post("/compare")
async def compare_objects(object1: str, object2: str):
    """Compara dois objetos IRR"""
    parsed1 = parse_irr_object(object1)
    parsed2 = parse_irr_object(object2)
    
    all_keys = set(parsed1.keys()) | set(parsed2.keys())
    
    differences = []
    for key in all_keys:
        val1 = parsed1.get(key)
        val2 = parsed2.get(key)
        
        if val1 != val2:
            differences.append({"field": key, "old": val1, "new": val2})
    
    return {
        "identical": len(differences) == 0,
        "differences": differences,
        "total_differences": len(differences)
    }


@app.get("/app/{path:path}")
async def serve_frontend_app(path: str):
    """Serve aplicação React compilada"""
    if not FRONTEND_DIST.exists():
        raise HTTPException(status_code=404, detail="Frontend não está compilado")
    return FileResponse(FRONTEND_DIST / "index.html")


# ============================================================================
# Main
# ============================================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host=os.getenv("API_HOST", "0.0.0.0"),
        port=int(os.getenv("API_PORT", "8000"))
    )
