import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  Globe,
  History,
  Loader2,
  Network,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';

const API_BASE = import.meta?.env?.VITE_API_BASE || '';

const FALLBACK_IRRS = {
  TC: { name: 'TC (Registro.br)', color: '#00A86B' },
  RADB: { name: 'RADB', color: '#3B82F6' },
  RIPE: { name: 'RIPE NCC', color: '#8B5CF6' },
  LACNIC: { name: 'LACNIC', color: '#F59E0B' },
  ARIN: { name: 'ARIN', color: '#EF4444' },
  APNIC: { name: 'APNIC', color: '#10B981' },
  AFRINIC: { name: 'AFRINIC', color: '#EC4899' },
  NTTCOM: { name: 'NTT', color: '#6366F1' },
  LEVEL3: { name: 'Level3', color: '#14B8A6' },
  ALTDB: { name: 'ALTDB', color: '#06b6d4' },
};

const IRR_TEMPLATES = {
  route: {
    name: 'Route',
    icon: Network,
    fields: [
      { name: 'route', label: 'Prefixo', required: true, placeholder: '192.0.2.0/24' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Descrição do bloco' },
      { name: 'origin', label: 'Origin AS', required: true, placeholder: 'AS64496' },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'notify', label: 'Notify', required: false, placeholder: 'noc@exemplo.com' },
      { name: 'remarks', label: 'Remarks', required: false, placeholder: 'Observações', multiline: true },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `route:          192.0.2.0/24
descr:          Descrição do bloco
origin:         AS64496
mnt-by:         MAINT-EXEMPLO
notify:         noc@exemplo.com.br
remarks:        Observações
source:         TC`,
  },
  route6: {
    name: 'Route6',
    icon: Network,
    fields: [
      { name: 'route6', label: 'Prefixo IPv6', required: true, placeholder: '2001:db8::/32' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Bloco IPv6' },
      { name: 'origin', label: 'Origin AS', required: true, placeholder: 'AS64496' },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'notify', label: 'Notify', required: false, placeholder: 'noc@exemplo.com' },
      { name: 'remarks', label: 'Remarks', required: false, placeholder: 'Observações', multiline: true },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `route6:         2001:db8::/32
descr:          Bloco IPv6
origin:         AS64496
mnt-by:         MAINT-EXEMPLO
source:         TC`,
  },
  'as-set': {
    name: 'AS-Set',
    icon: Database,
    fields: [
      { name: 'as-set', label: 'Nome do AS-Set', required: true, placeholder: 'AS-EXEMPLO' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Meu AS e clientes' },
      { name: 'members', label: 'Membros', required: true, placeholder: 'AS64496, AS64497, AS-CLIENTE', multiline: true },
      { name: 'tech-c', label: 'Tech-C', required: false, placeholder: 'HANDLE-TECH' },
      { name: 'admin-c', label: 'Admin-C', required: false, placeholder: 'HANDLE-ADMIN' },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'notify', label: 'Notify', required: false, placeholder: 'noc@exemplo.com' },
      { name: 'remarks', label: 'Remarks', required: false, placeholder: 'Observações', multiline: true },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `as-set:         AS-EXEMPLO
descr:          Meu AS e clientes
members:        AS64496
members:        AS64497
members:        AS-CLIENTE
tech-c:         HANDLE-TECH
admin-c:        HANDLE-ADMIN
mnt-by:         MAINT-EXEMPLO
source:         TC`,
  },
  'aut-num': {
    name: 'Aut-Num',
    icon: FileText,
    fields: [
      { name: 'aut-num', label: 'ASN', required: true, placeholder: 'AS64496' },
      { name: 'as-name', label: 'Nome', required: true, placeholder: 'EXEMPLO-AS' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Empresa Exemplo Ltda' },
      { name: 'import', label: 'Import', required: false, placeholder: 'from AS-ANY accept ANY', multiline: true },
      { name: 'export', label: 'Export', required: false, placeholder: 'to AS-ANY announce AS-EXEMPLO', multiline: true },
      { name: 'mp-import', label: 'MP-Import', required: false, placeholder: 'afi ipv6.unicast from AS-ANY accept ANY', multiline: true },
      { name: 'mp-export', label: 'MP-Export', required: false, placeholder: 'afi ipv6.unicast to AS-ANY announce AS-EXEMPLO', multiline: true },
      { name: 'admin-c', label: 'Admin-C', required: true, placeholder: 'HANDLE-ADMIN' },
      { name: 'tech-c', label: 'Tech-C', required: true, placeholder: 'HANDLE-TECH' },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `aut-num:        AS64496
as-name:        EXEMPLO-AS
descr:          Empresa Exemplo Ltda
import:         from AS-ANY accept ANY
export:         to AS-ANY announce AS-EXEMPLO
mp-import:      afi ipv6.unicast from AS-ANY accept ANY
mp-export:      afi ipv6.unicast to AS-ANY announce AS-EXEMPLO
admin-c:        HANDLE-ADMIN
tech-c:         HANDLE-TECH
mnt-by:         MAINT-EXEMPLO
source:         TC`,
  },
  'filter-set': {
    name: 'Filter-Set',
    icon: Filter,
    fields: [
      { name: 'filter-set', label: 'Filter-Set', required: true, placeholder: 'fltr-EXEMPLO-IN' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Filtro de entrada' },
      { name: 'filter', label: 'Filter', required: true, placeholder: 'AS-EXEMPLO', multiline: true },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `filter-set:     fltr-EXEMPLO-IN
descr:          Filtro de entrada
filter:         AS-EXEMPLO
mnt-by:         MAINT-EXEMPLO
source:         TC`,
  },
  'peering-set': {
    name: 'Peering-Set',
    icon: Globe,
    fields: [
      { name: 'peering-set', label: 'Peering-Set', required: true, placeholder: 'prng-EXEMPLO-PEERS' },
      { name: 'descr', label: 'Descrição', required: true, placeholder: 'Lista de peers' },
      { name: 'peering', label: 'Peering', required: true, placeholder: 'AS64496 at 200.200.200.1', multiline: true },
      { name: 'mnt-by', label: 'Maintainer', required: true, placeholder: 'MAINT-EXEMPLO' },
      { name: 'source', label: 'Source', required: true, placeholder: 'TC' },
    ],
    example: `peering-set:    prng-EXEMPLO-PEERS
descr:          Lista de peers
peering:        AS64496 at 200.200.200.1
mnt-by:         MAINT-EXEMPLO
source:         TC`,
  },
};

const ObjectTypeBadge = ({ type }) => {
  const colors = {
    route: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    route6: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    'as-set': 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    'aut-num': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    'filter-set': 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    'peering-set': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  };
  return (
    <span className={`px-2 py-0.5 text-xs font-mono rounded border ${colors[type] || 'bg-slate-700/20 text-slate-200 border-slate-600/40'}`}>
      {type}
    </span>
  );
};

const SourceBadge = ({ source, color }) => (
  <span
    className="px-2 py-0.5 text-xs font-semibold rounded border"
    style={{
      backgroundColor: `${color || '#475569'}26`,
      color: color || '#cbd5e1',
      borderColor: `${color || '#475569'}40`,
    }}
  >
    {source}
  </span>
);

const QueryResult = ({ result, onCopy, onEdit, color }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-slate-800/60 rounded-xl border border-slate-700/60 overflow-hidden hover:border-slate-600 transition-colors">
      <button
        className="w-full flex items-center justify-between px-4 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3">
          {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          <ObjectTypeBadge type={result.type} />
          <span className="font-mono text-white">{result.key}</span>
        </div>
        <div className="flex items-center gap-2">
          <SourceBadge source={result.source} color={color} />
          <button
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition"
            onClick={(e) => {
              e.stopPropagation();
              onCopy(result.raw);
            }}
            title="Copiar"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            className="p-1.5 text-emerald-400 hover:text-white hover:bg-emerald-500/10 rounded transition"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(result);
            }}
            title="Editar"
          >
            <Edit3 className="w-4 h-4" />
          </button>
        </div>
      </button>
      {open && (
        <div className="border-t border-slate-700/60 bg-slate-900/70 p-4">
          <pre className="text-sm font-mono text-slate-200 whitespace-pre-wrap">{result.raw}</pre>
        </div>
      )}
    </div>
  );
};

const HistoryRow = ({ row, colors }) => {
  const icons = {
    created: Plus,
    modified: Edit3,
    deleted: Trash2,
  };
  const Icon = icons[row.action] || History;
  return (
    <div className="flex items-center gap-3 bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3">
      <div className="p-2 rounded-lg bg-slate-900/60">
        <Icon className="w-4 h-4 text-emerald-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm">
          <ObjectTypeBadge type={row.object_type} />
          <span className="font-mono text-white truncate">{row.object_key}</span>
        </div>
        <p className="text-xs text-slate-400">
          {row.user} • {new Date(row.created_at).toLocaleString('pt-BR')}
        </p>
      </div>
      <SourceBadge source={row.source} color={colors[row.source]?.color} />
    </div>
  );
};

const fieldLine = (name, value) => `${`${name}:`.padEnd(16)}${value}`;

const splitValues = (value) =>
  value
    .split(/\n|,/)
    .map((v) => v.trim())
    .filter(Boolean);

export default function IRRManager() {
  const [irrs, setIrrs] = useState(FALLBACK_IRRS);
  const [selectedIRRs, setSelectedIRRs] = useState(['TC', 'RADB', 'LACNIC']);
  const [activeTab, setActiveTab] = useState('query');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState('all');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [searchMeta, setSearchMeta] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState('route');
  const [formData, setFormData] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [generated, setGenerated] = useState(null);
  const [validation, setValidation] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyFilters, setHistoryFilters] = useState({ type: 'all', action: 'all', source: 'all' });
  const [notification, setNotification] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [expandTarget, setExpandTarget] = useState('');
  const [expandResult, setExpandResult] = useState(null);
  const [isExpanding, setIsExpanding] = useState(false);
  const [bgpqTarget, setBgpqTarget] = useState('');
  const [bgpqFormat, setBgpqFormat] = useState('cisco');
  const [bgpqIPv6, setBgpqIPv6] = useState(false);
  const [bgpqResult, setBgpqResult] = useState(null);
  const [isBgpqLoading, setIsBgpqLoading] = useState(false);

  const selectedColors = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(irrs).map(([k, v]) => [k, { color: v.color || '#34d399', name: v.name }])
      ),
    [irrs]
  );

  const notify = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3200);
  };

  const copyText = async (text, message = 'Copiado!') => {
    try {
      await navigator.clipboard.writeText(text);
      notify(message);
    } catch {
      notify('Falha ao copiar', 'error');
    }
  };

  const fetchApi = async (path, options = {}) => {
    const resp = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!resp.ok) {
      const detail = await resp.text();
      throw new Error(detail || resp.statusText);
    }
    return resp.json();
  };

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchApi('/irrs');
        const mapped = Object.fromEntries(data.irrs.map((i) => [i.code, { name: i.name, color: i.color || FALLBACK_IRRS[i.code]?.color }]));
        setIrrs({ ...FALLBACK_IRRS, ...mapped });
        if (!selectedIRRs.length) {
          setSelectedIRRs(Object.keys(mapped).slice(0, 3));
        }
      } catch {
        setIrrs(FALLBACK_IRRS);
      }
    };
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadHistory();
  }, [historyFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadHistory = async () => {
    try {
      const params = new URLSearchParams();
      if (historyFilters.type !== 'all') params.append('object_type', historyFilters.type);
      if (historyFilters.action !== 'all') params.append('action', historyFilters.action);
      if (historyFilters.source !== 'all') params.append('source', historyFilters.source);
      params.append('limit', '50');
      const data = await fetchApi(`/history?${params.toString()}`);
      setHistory(data.history || []);
    } catch (err) {
      notify('Não foi possível carregar o histórico', 'error');
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || !selectedIRRs.length) return;
    setIsSearching(true);
    setResults([]);
    setSearchMeta(null);
    try {
      const payload = {
        query: searchQuery.trim(),
        sources: selectedIRRs,
      };
      if (searchType !== 'all') payload.object_type = searchType;
      const data = await fetchApi('/query', { method: 'POST', body: JSON.stringify(payload) });
      setResults(data.results || []);
      setSearchMeta({ duration: data.duration_ms, total: data.total, errors: data.errors });
    } catch (err) {
      notify(`Erro na busca: ${err.message}`, 'error');
    } finally {
      setIsSearching(false);
    }
  };

  const validateForm = () => {
    const template = IRR_TEMPLATES[selectedTemplate];
    const errs = {};
    template.fields.forEach((field) => {
      const value = formData[field.name];
      if (field.required && !value) {
        errs[field.name] = 'Obrigatório';
      }
      if (field.name === 'origin' && value && !/^AS\d+$/i.test(value)) {
        errs[field.name] = 'Use formato AS123';
      }
      if (field.name === 'as-set' && value && !/^AS-[\w-]+$/i.test(value)) {
        errs[field.name] = 'Comece com AS-';
      }
    });
    setFormErrors(errs);
    return !Object.keys(errs).length;
  };

  const buildObjectText = () => {
    const template = IRR_TEMPLATES[selectedTemplate];
    const lines = [];
    template.fields.forEach((field) => {
      const value = formData[field.name];
      if (!value) return;
      if (field.name === 'members') {
        splitValues(value).forEach((v) => lines.push(fieldLine(field.name, v)));
        return;
      }
      if (field.multiline) {
        splitValues(value).forEach((v) => lines.push(fieldLine(field.name, v)));
        return;
      }
      lines.push(fieldLine(field.name, value));
    });
    return lines.join('\n');
  };

  const preparePayload = () => {
    const payload = {};
    IRR_TEMPLATES[selectedTemplate].fields.forEach((field) => {
      if (formData[field.name]) {
        if (['members', 'remarks', 'import', 'export', 'mp-import', 'mp-export', 'peering', 'filter'].includes(field.name)) {
          payload[field.name] = splitValues(formData[field.name]);
        } else {
          payload[field.name] = formData[field.name];
        }
      }
    });
    return payload;
  };

  const handleGenerate = async () => {
    if (!validateForm()) {
      notify('Corrija os campos destacados', 'error');
      return;
    }
    setIsSaving(true);
    setGenerated(null);
    setValidation(null);
    try {
      const payload = preparePayload();
      let data;
      if (selectedTemplate === 'route') {
        data = await fetchApi('/generate/route', { method: 'POST', body: JSON.stringify(payload) });
      } else if (selectedTemplate === 'route6') {
        data = await fetchApi('/generate/route6', { method: 'POST', body: JSON.stringify(payload) });
      } else if (selectedTemplate === 'as-set') {
        data = await fetchApi('/generate/as-set', { method: 'POST', body: JSON.stringify(payload) });
      } else {
        const content = buildObjectText();
        const validationResponse = await fetchApi('/validate', {
          method: 'POST',
          body: JSON.stringify({ obj_type: selectedTemplate, content }),
        });
        data = { content, validation: validationResponse };
      }
      setGenerated(data.content);
      setValidation(data.validation);
      try {
        await fetchApi('/history', {
          method: 'POST',
          body: JSON.stringify({
            object_type: selectedTemplate,
            object_key: Object.values(payload)[0] || 'object',
            action: 'created',
            source: payload.source || 'TC',
            user: 'ui-user',
            content_after: data.content,
          }),
        });
        loadHistory();
      } catch (e) {
        /* silent */
      }
      notify('Objeto gerado e validado');
    } catch (err) {
      notify(`Erro ao gerar: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (result) => {
    setActiveTab('create');
    const templateKey = Object.keys(IRR_TEMPLATES).find((key) => key === result.type) || 'route';
    setSelectedTemplate(templateKey);
    const parsed = {};
    result.raw.split('\n').forEach((line) => {
      const match = line.match(/^([\w-]+):\s*(.*)$/);
      if (match) {
        const [, name, value] = match;
        parsed[name] = parsed[name] ? `${parsed[name]}\n${value}` : value;
      }
    });
    setFormData(parsed);
  };

  const handleExpand = async () => {
    if (!expandTarget.trim()) return;
    setIsExpanding(true);
    setExpandResult(null);
    try {
      const params = new URLSearchParams({ sources: selectedIRRs.join(','), max_depth: '3' });
      const data = await fetchApi(`/expand/${expandTarget.trim()}?${params.toString()}`);
      setExpandResult(data);
    } catch (err) {
      notify(`Erro ao expandir: ${err.message}`, 'error');
    } finally {
      setIsExpanding(false);
    }
  };

  const handleBgpq = async () => {
    if (!bgpqTarget.trim()) return;
    setIsBgpqLoading(true);
    setBgpqResult(null);
    try {
      const params = new URLSearchParams({
        format: bgpqFormat,
        ipv6: bgpqIPv6 ? 'true' : 'false',
        sources: selectedIRRs.join(','),
      });
      const data = await fetchApi(`/bgpq4/${bgpqTarget.trim()}?${params.toString()}`);
      setBgpqResult(data);
    } catch (err) {
      notify(`Erro ao gerar prefix-list: ${err.message}`, 'error');
    } finally {
      setIsBgpqLoading(false);
    }
  };

  const stats = useMemo(() => {
    const total = history.length;
    return {
      total,
      created: history.filter((h) => h.action === 'created').length,
      modified: history.filter((h) => h.action === 'modified').length,
      deleted: history.filter((h) => h.action === 'deleted').length,
    };
  }, [history]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="border-b border-slate-800/60 bg-slate-900/70 sticky top-0 backdrop-blur-lg z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">IRR Manager</h1>
              <p className="text-xs text-slate-400 font-medium">Consulta, geração e histórico de objetos IRR</p>
            </div>
          </div>
          <nav className="flex bg-slate-800/60 rounded-xl p-1">
            {[
              { id: 'query', label: 'Consulta', icon: Search },
              { id: 'create', label: 'Criar/Editar', icon: Plus },
              { id: 'history', label: 'Histórico', icon: History },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === tab.id ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25' : 'text-slate-300 hover:text-white'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {notification && (
        <div
          className={`fixed top-20 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border shadow-xl ${
            notification.type === 'error'
              ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
              : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-100'
          }`}
        >
          {notification.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
          <span className="text-sm font-medium">{notification.message}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {activeTab === 'query' && (
          <div className="space-y-6">
            <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm text-slate-300 font-semibold">
                <Globe className="w-4 h-4 text-emerald-400" />
                IRRs para consulta
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(irrs).map(([key, server]) => {
                  const isOn = selectedIRRs.includes(key);
                  return (
                    <button
                      key={key}
                      onClick={() =>
                        setSelectedIRRs((prev) => (isOn ? prev.filter((v) => v !== key) : [...prev, key]))
                      }
                      className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition ${
                        isOn ? 'shadow-lg' : 'text-slate-300 hover:text-white'
                      }`}
                      style={
                        isOn
                          ? {
                              backgroundColor: `${server.color || '#34d399'}26`,
                              color: server.color || '#34d399',
                              borderColor: `${server.color || '#34d399'}40`,
                              boxShadow: `0 8px 24px ${server.color || '#34d399'}20`,
                            }
                          : { borderColor: '#475569' }
                      }
                    >
                      {server.name || key}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex-1 relative">
                  <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="Buscar por ASN, prefixo, AS-Set..."
                    className="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl pl-12 pr-4 py-3 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/50 outline-none"
                  />
                </div>
                <select
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value)}
                  className="bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500/50"
                >
                  <option value="all">Todos</option>
                  <option value="route">Route</option>
                  <option value="route6">Route6</option>
                  <option value="as-set">AS-Set</option>
                  <option value="aut-num">Aut-Num</option>
                  <option value="filter-set">Filter-Set</option>
                  <option value="peering-set">Peering-Set</option>
                </select>
                <button
                  onClick={handleSearch}
                  disabled={isSearching || !searchQuery.trim()}
                  className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 rounded-xl font-semibold disabled:opacity-60 shadow-lg shadow-emerald-500/20"
                >
                  {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Buscar
                </button>
              </div>
              <div className="text-sm text-slate-400 flex items-center gap-3">
                Exemplos:
                {['AS64496', 'AS-EXEMPLO', '192.0.2.0/24', '2001:db8::/32'].map((example) => (
                  <button
                    key={example}
                    onClick={() => setSearchQuery(example)}
                    className="font-mono text-emerald-400 hover:text-emerald-300"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </section>

            {searchMeta && (
              <div className="flex items-center gap-4 text-sm text-slate-400">
                <span>{searchMeta.total} resultado(s) • {searchMeta.duration} ms</span>
                {searchMeta.errors && Object.keys(searchMeta.errors).length > 0 && (
                  <span className="text-amber-400">
                    Erros: {Object.entries(searchMeta.errors).map(([k, v]) => `${k}=${v}`).join(', ')}
                  </span>
                )}
              </div>
            )}

            {results.length > 0 ? (
              <div className="space-y-2">
                {results.map((result, idx) => (
                  <QueryResult
                    key={`${result.source}-${result.key}-${idx}`}
                    result={result}
                    onCopy={(text) => copyText(text)}
                    onEdit={handleEdit}
                    color={selectedColors[result.source]?.color}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-500 py-12">
                {!isSearching && 'Sem resultados ainda. Faça uma consulta.'}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <Network className="w-4 h-4 text-emerald-400" />
                  Expandir AS-Set
                </div>
                <div className="flex gap-2">
                  <input
                    value={expandTarget}
                    onChange={(e) => setExpandTarget(e.target.value)}
                    placeholder="AS-EXEMPLO"
                    className="flex-1 bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <button
                    onClick={handleExpand}
                    className="px-4 py-2 bg-slate-700/70 rounded-lg text-sm font-semibold hover:bg-slate-600/60 flex items-center gap-2"
                  >
                    {isExpanding ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Expandir'}
                  </button>
                </div>
                {expandResult && (
                  <div className="text-sm text-slate-200 space-y-1">
                    <p>ASNs encontrados: {expandResult.total_asns}</p>
                    <p className="font-mono text-emerald-300 break-words">{expandResult.expanded_asns.join(', ')}</p>
                  </div>
                )}
              </div>

              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  Prefix-List estilo bgpq4
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      value={bgpqTarget}
                      onChange={(e) => setBgpqTarget(e.target.value)}
                      placeholder="AS-EXEMPLO"
                      className="flex-1 bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <select
                      value={bgpqFormat}
                      onChange={(e) => setBgpqFormat(e.target.value)}
                      className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none"
                    >
                      <option value="cisco">Cisco</option>
                      <option value="juniper">Juniper</option>
                      <option value="mikrotik">MikroTik</option>
                      <option value="huawei">Huawei</option>
                      <option value="bird">BIRD</option>
                    </select>
                    <label className="flex items-center gap-2 text-sm text-slate-300">
                      <input type="checkbox" checked={bgpqIPv6} onChange={(e) => setBgpqIPv6(e.target.checked)} />
                      IPv6
                    </label>
                    <button
                      onClick={handleBgpq}
                      className="px-4 py-2 bg-slate-700/70 rounded-lg text-sm font-semibold hover:bg-slate-600/60 flex items-center gap-2"
                    >
                      {isBgpqLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Gerar'}
                    </button>
                  </div>
                  {bgpqResult && (
                    <div className="bg-slate-900/60 border border-slate-800/60 rounded-lg p-3 space-y-2">
                      <p className="text-xs text-slate-400">ASNs: {bgpqResult.asns_found.join(', ')}</p>
                      <pre className="text-xs font-mono text-emerald-200 whitespace-pre-wrap">{bgpqResult.config}</pre>
                      <div className="flex gap-2">
                        <button
                          onClick={() => copyText(bgpqResult.config, 'Config copiada')}
                          className="text-sm px-3 py-1.5 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-200"
                        >
                          Copiar
                        </button>
                        <button
                          onClick={() => {
                            const blob = new Blob([bgpqResult.config], { type: 'text/plain' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${bgpqTarget || 'prefix-list'}.txt`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="text-sm px-3 py-1.5 bg-slate-700/60 border border-slate-600 rounded-lg"
                        >
                          Baixar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-3">
              <div className="text-sm text-slate-400 font-semibold flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                Templates
              </div>
              {Object.entries(IRR_TEMPLATES).map(([key, t]) => {
                const Icon = t.icon;
                const active = key === selectedTemplate;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      setSelectedTemplate(key);
                      setFormData({});
                      setFormErrors({});
                      setGenerated(null);
                      setValidation(null);
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                      active ? 'bg-emerald-500/10 border-emerald-500/40 text-white' : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <div>
                      <p className="text-sm font-semibold">{t.name}</p>
                      <p className="text-xs text-slate-400">Campos: {t.fields.length}</p>
                    </div>
                  </button>
                );
              })}

              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3">
                <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Exemplo</p>
                <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap">{IRR_TEMPLATES[selectedTemplate].example}</pre>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Plus className="w-5 h-5 text-emerald-400" />
                    Novo {IRR_TEMPLATES[selectedTemplate].name}
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {IRR_TEMPLATES[selectedTemplate].fields.map((field) => (
                    <div key={field.name} className="space-y-1">
                      <label className="text-sm text-slate-300 font-medium">
                        {field.label}
                        {field.required && <span className="text-rose-400 ml-1">*</span>}
                      </label>
                      {field.multiline ? (
                        <textarea
                          rows={3}
                          value={formData[field.name] || ''}
                          onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                          placeholder={field.placeholder}
                          className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm font-mono placeholder:text-slate-500 outline-none focus:ring-2 ${
                            formErrors[field.name] ? 'border-rose-400/60 focus:ring-rose-400/60' : 'border-slate-700/60 focus:ring-emerald-500/40'
                          }`}
                        />
                      ) : (
                        <input
                          value={formData[field.name] || ''}
                          onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                          placeholder={field.placeholder}
                          className={`w-full bg-slate-900/60 border rounded-lg px-3 py-2 text-sm font-mono placeholder:text-slate-500 outline-none focus:ring-2 ${
                            formErrors[field.name] ? 'border-rose-400/60 focus:ring-rose-400/60' : 'border-slate-700/60 focus:ring-emerald-500/40'
                          }`}
                        />
                      )}
                      {formErrors[field.name] && (
                        <p className="text-xs text-rose-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          {formErrors[field.name]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {generated && (
                  <div className="bg-slate-900/70 border border-emerald-500/30 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-emerald-300">Objeto gerado</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => copyText(generated)}
                          className="px-3 py-1.5 text-sm bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-100"
                        >
                          Copiar
                        </button>
                        <button
                          onClick={() => {
                            const blob = new Blob([generated], { type: 'text/plain' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${selectedTemplate}.txt`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="px-3 py-1.5 text-sm bg-slate-700/60 border border-slate-600 rounded-lg"
                        >
                          Exportar
                        </button>
                      </div>
                    </div>
                    <pre className="text-sm font-mono text-emerald-100 whitespace-pre-wrap">{generated}</pre>
                  </div>
                )}

                {validation && (
                  <div className="bg-slate-900/70 border border-slate-700/60 rounded-xl p-4 space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                      <Shield className="w-4 h-4" />
                      Validação {validation.valid ? 'OK' : 'com alertas'}
                    </div>
                    {validation.errors?.length > 0 && (
                      <div className="text-rose-300">
                        Erros: {validation.errors.join('; ')}
                      </div>
                    )}
                    {validation.warnings?.length > 0 && (
                      <div className="text-amber-300">
                        Warnings: {validation.warnings.join('; ')}
                      </div>
                    )}
                    {validation.suggestions?.length > 0 && (
                      <div className="text-slate-200">
                        Sugestões: {validation.suggestions.join('; ')}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={handleGenerate}
                    disabled={isSaving}
                    className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 rounded-xl font-semibold shadow-lg shadow-emerald-500/20 disabled:opacity-60"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Gerar e validar
                  </button>
                  <button
                    onClick={() => setFormData({})}
                    className="px-4 py-3 bg-slate-700/60 rounded-xl text-sm"
                  >
                    Limpar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-400" />
                  Histórico
                </h2>
                <p className="text-sm text-slate-400">Últimas alterações registradas</p>
              </div>
              <div className="flex gap-2">
                <button onClick={loadHistory} className="px-3 py-2 bg-slate-700/60 rounded-lg text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Atualizar
                </button>
                <button
                  onClick={() => {
                    const csv = [
                      ['Data', 'Tipo', 'Objeto', 'Ação', 'Usuário', 'Source'].join(','),
                      ...history.map((h) =>
                        [
                          h.created_at,
                          h.object_type,
                          h.object_key,
                          h.action,
                          h.user,
                          h.source,
                        ].join(',')
                      ),
                    ].join('\n');
                    const blob = new Blob([csv], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'irr-history.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-2 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-sm text-emerald-100"
                >
                  <Download className="w-4 h-4 inline" /> Exportar
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <select
                value={historyFilters.type}
                onChange={(e) => setHistoryFilters((prev) => ({ ...prev, type: e.target.value }))}
                className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none"
              >
                <option value="all">Todos os tipos</option>
                {Object.keys(IRR_TEMPLATES).map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
              <select
                value={historyFilters.action}
                onChange={(e) => setHistoryFilters((prev) => ({ ...prev, action: e.target.value }))}
                className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none"
              >
                <option value="all">Todas ações</option>
                <option value="created">Criado</option>
                <option value="modified">Modificado</option>
                <option value="deleted">Deletado</option>
              </select>
              <select
                value={historyFilters.source}
                onChange={(e) => setHistoryFilters((prev) => ({ ...prev, source: e.target.value }))}
                className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2 text-sm outline-none"
              >
                <option value="all">Todos sources</option>
                {Object.keys(irrs).map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              {history.length === 0 && <p className="text-slate-500">Sem registros ainda.</p>}
              {history.map((row) => (
                <HistoryRow key={row.id} row={row} colors={selectedColors} />
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3">
                <p className="text-xs text-slate-400">Total</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3">
                <p className="text-xs text-slate-400">Criados</p>
                <p className="text-2xl font-bold text-emerald-300">{stats.created}</p>
              </div>
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3">
                <p className="text-xs text-slate-400">Modificados</p>
                <p className="text-2xl font-bold text-amber-300">{stats.modified}</p>
              </div>
              <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-3">
                <p className="text-xs text-slate-400">Deletados</p>
                <p className="text-2xl font-bold text-rose-300">{stats.deleted}</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
