import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  LayoutGrid,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { AdminAuthStatus, PortfolioConfig, ProjectItem, ProjectSide } from '../types';

export type AdminTab = 'video' | 'projects' | 'whatsapp';

interface AdminModalProps {
  isOpen: boolean;
  initialTab: AdminTab;
  config: PortfolioConfig;
  authToken: string | null;
  onAuthTokenChange: (token: string | null) => void;
  onConfigSaved: (nextConfig: PortfolioConfig) => void;
  onClose: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  initialTab,
  config,
  authToken,
  onAuthTokenChange,
  onConfigSaved,
  onClose,
}) => {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [draft, setDraft] = useState<PortfolioConfig>(config);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  // New project form
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSide, setNewSide] = useState<ProjectSide>('both');
  const [newCategory, setNewCategory] = useState('Web App');
  const [newDesc, setNewDesc] = useState('');
  const [newThumb, setNewThumb] = useState('');
  const [newMode, setNewMode] = useState<'live' | 'poster'>('live');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setDraft(config);
  }, [config, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: AdminAuthStatus) => {
        if (active) setAuthStatus(data);
      })
      .catch(() => {
        if (active) setAuthStatus({ configured: true, envManaged: false });
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.trim().length < 4) {
      setAuthError('A senha precisa ter pelo menos 4 caracteres.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('As senhas digitadas não coincidem.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Não foi possível criar a senha.');
        return;
      }
      onAuthTokenChange(data.token);
      setAuthStatus({ configured: true, envManaged: false });
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch {
      setAuthError('Erro de conexão ao criar senha.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Senha incorreta.');
        return;
      }
      onAuthTokenChange(data.token);
      setPasswordInput('');
    } catch {
      setAuthError('Erro de conexão ao entrar.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveConfig = async (configToSave: PortfolioConfig = draft) => {
    if (!authToken) return;
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(configToSave),
      });
      const data = await res.json();
      if (res.status === 401) {
        onAuthTokenChange(null);
        setAuthError('Sessão expirada. Digite sua senha novamente.');
        return;
      }
      if (!res.ok) {
        setSaveError(data.error || 'Erro ao salvar configurações.');
        return;
      }
      onConfigSaved(data);
      setDraft(data);
      setSaveMessage('Configurações salvas e publicadas!');
      window.setTimeout(() => setSaveMessage(''), 3000);
    } catch {
      setSaveError('Falha de rede ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authToken) return;
    setUploadingVideo(true);
    setUploadStatus('Enviando vídeo...');
    setSaveError('');
    try {
      const res = await fetch('/api/admin/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'video/mp4',
          Authorization: `Bearer ${authToken}`,
        },
        body: file,
      });
      const data = await res.json();
      if (res.status === 401) {
        onAuthTokenChange(null);
        setAuthError('Sessão expirada. Entre novamente.');
        return;
      }
      if (!res.ok) {
        setUploadStatus('');
        setSaveError(data.error || 'Falha no envio do vídeo.');
        return;
      }
      const nextDraft = { ...draft, videoUrl: data.url };
      setDraft(nextDraft);
      setUploadStatus('Vídeo enviado! Salvando na vitrine...');
      await handleSaveConfig(nextDraft);
      setUploadStatus('Vídeo publicado na tela central!');
    } catch {
      setUploadStatus('');
      setSaveError('Erro ao enviar arquivo de vídeo.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const sideItems = draft.projects.filter((p) => p.side === newSide);
    const nextOrder = sideItems.length > 0 ? Math.max(...sideItems.map((p) => p.order)) + 1 : 1;

    const item: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: newTitle.trim(),
      url: newUrl.trim(),
      side: newSide,
      category: newCategory.trim() || 'Projeto Web',
      description: newDesc.trim(),
      thumbnailUrl: newThumb.trim(),
      previewMode: newMode,
      visible: true,
      order: nextOrder,
    };

    const nextDraft = {
      ...draft,
      projects: [...draft.projects, item],
    };
    setDraft(nextDraft);
    setNewTitle('');
    setNewUrl('');
    setNewDesc('');
    setNewThumb('');
  };

  const updateProject = (id: string, patch: Partial<ProjectItem>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const removeProject = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
  };

  const moveProject = (id: string, direction: -1 | 1) => {
    const sorted = [...draft.projects].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((p) => p.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const copy = [...sorted];
    const [moved] = copy.splice(idx, 1);
    copy.splice(swapIdx, 0, moved);

    setDraft((prev) => ({
      ...prev,
      projects: copy.map((item, i) => ({ ...item, order: i + 1 })),
    }));
  };

  const sortedProjects = [...draft.projects].sort((a, b) => a.order - b.order);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Painel Administrativo"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-900/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Painel Administrativo
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {authToken && (
              <button
                type="button"
                onClick={() => onAuthTokenChange(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Bloquear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              aria-label="Fechar painel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate OR Admin Workspace */}
        {!authToken ? (
          <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
            <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
              {authStatus && !authStatus.configured ? (
                <form onSubmit={handleSetupPassword} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-white">
                      Criar Senha de Administrador
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Primeiro acesso detectado. Defina sua senha para proteger o envio de vídeos, edição de links nas abas e textos do site.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Nova senha
                    </label>
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Mínimo de 4 caracteres"
                      required
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Confirmar senha
                    </label>
                    <input
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Repita a senha"
                      required
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <p className="text-xs font-medium text-rose-400">{authError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {authLoading ? 'Salvando...' : 'Definir Senha e Acessar'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-white">
                      Acesso Restrito
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Digite sua senha administrativa para selecionar vídeos, alterar descrições e configurar os links das abas.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Senha do administrador
                    </label>
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Digite sua senha"
                      required
                      autoFocus
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <p className="text-xs font-medium text-rose-400">{authError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-60"
                  >
                    {authLoading ? 'Verificando...' : 'Entrar no Painel'}
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto border-b border-zinc-800 bg-zinc-950 px-5 py-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'video'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Vídeo & Descrições</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'projects'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Abas & Links ({draft.projects.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('whatsapp')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'whatsapp'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {activeTab === 'video' && (
                <div className="space-y-6">
                  {/* Video Selection / Upload */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        Vídeo Central de Apresentação
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Envie um vídeo direto do seu celular/computador ou cole um link do YouTube, Vimeo ou MP4.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingVideo ? 'Enviando...' : 'Selecionar Vídeo do Dispositivo'}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          onChange={handleVideoFileUpload}
                          disabled={uploadingVideo}
                          className="hidden"
                        />
                      </label>
                      {uploadStatus && (
                        <span className="text-xs text-emerald-400">{uploadStatus}</span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          URL do Vídeo (YouTube, Vimeo, MP4 ou enviado)
                        </label>
                        <input
                          type="text"
                          value={draft.videoUrl}
                          onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
                          placeholder="https://youtube.com/watch?v=... ou /uploads/..."
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Título na barra do vídeo
                        </label>
                        <input
                          type="text"
                          value={draft.videoTitle}
                          onChange={(e) => setDraft({ ...draft, videoTitle: e.target.value })}
                          placeholder="Apresentação Geral dos Projetos"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={draft.mirrorVideoOnSides}
                        onChange={(e) =>
                          setDraft({ ...draft, mirrorVideoOnSides: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                      />
                      <span>
                        Exibir cópia pequena deste vídeo rolando nas laterais (Esquerda e Direita)
                      </span>
                    </label>
                  </div>

                  {/* Brand & Top Description */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Cabeçalho & Descrição em Cima do Vídeo
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Nome da Marca (Topo)
                        </label>
                        <input
                          type="text"
                          value={draft.brandName}
                          onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Subtítulo Superior (Destaque)
                        </label>
                        <input
                          type="text"
                          value={draft.topKicker}
                          onChange={(e) => setDraft({ ...draft, topKicker: e.target.value })}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Título Principal (Acima do Vídeo)
                      </label>
                      <input
                        type="text"
                        value={draft.topTitle}
                        onChange={(e) => setDraft({ ...draft, topTitle: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Descrição em Cima do Vídeo
                      </label>
                      <textarea
                        rows={3}
                        value={draft.topDescription}
                        onChange={(e) => setDraft({ ...draft, topDescription: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bottom Description */}
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Descrição em Baixo do Vídeo
                    </h3>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Título Inferior
                      </label>
                      <input
                        type="text"
                        value={draft.bottomTitle}
                        onChange={(e) => setDraft({ ...draft, bottomTitle: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Texto / Descrição Completa (Abaixo do Vídeo)
                      </label>
                      <textarea
                        rows={4}
                        value={draft.bottomDescription}
                        onChange={(e) => setDraft({ ...draft, bottomDescription: e.target.value })}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'projects' && (
                <div className="space-y-6">
                  {/* Add Project Form */}
                  <form
                    onSubmit={handleAddProject}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-white">
                      Adicionar Novo Link / Projeto nas Abas
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Nome do Projeto</label>
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="Ex: Loja Virtual Moda"
                          required
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Link do Projeto (Site Vercel ou Vídeo)</label>
                        <input
                          type="text"
                          value={newUrl}
                          onChange={(e) => setNewUrl(e.target.value)}
                          placeholder="https://meu-projeto.vercel.app ou link de vídeo"
                          required
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Onde exibir</label>
                        <select
                          value={newSide}
                          onChange={(e) => setNewSide(e.target.value as ProjectSide)}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="both">Ambos os lados (Esquerda e Direita)</option>
                          <option value="left">Somente Lado Esquerdo</option>
                          <option value="right">Somente Lado Direito</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Categoria</label>
                        <input
                          type="text"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          placeholder="Sistema Web, Loja..."
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Modo Inicial do Quadro</label>
                        <select
                          value={newMode}
                          onChange={(e) => setNewMode(e.target.value as 'live' | 'poster')}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="live">Ao Vivo (Site no Quadro)</option>
                          <option value="poster">Capa (Imagem + Botão Ao Vivo)</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-zinc-300">Imagem de Capa (Opcional)</label>
                        <input
                          type="text"
                          value={newThumb}
                          onChange={(e) => setNewThumb(e.target.value)}
                          placeholder="https://... (opcional)"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-zinc-300">Descrição curta</label>
                      <input
                        type="text"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="Resumo do que o cliente encontra neste projeto"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adicionar à Lista</span>
                    </button>
                  </form>

                  {/* Posted Projects List */}
                  <div className="space-y-3">
                    <h4 className="font-display text-sm font-semibold text-zinc-200">
                      Projetos e Links Postados ({sortedProjects.length})
                    </h4>

                    {sortedProjects.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-500">
                        Nenhum projeto ou link postado ainda. Use o formulário acima para adicionar.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sortedProjects.map((proj, index) => (
                          <div
                            key={proj.id}
                            className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                                #{index + 1} ·{' '}
                                {proj.side === 'both'
                                  ? 'Esquerda e Direita'
                                  : proj.side === 'left'
                                  ? 'Esquerda'
                                  : 'Direita'}
                              </span>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => moveProject(proj.id, -1)}
                                  disabled={index === 0}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white disabled:opacity-40"
                                  title="Subir"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveProject(proj.id, 1)}
                                  disabled={index === sortedProjects.length - 1}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white disabled:opacity-40"
                                  title="Descer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <select
                                  value={proj.side}
                                  onChange={(e) =>
                                    updateProject(proj.id, {
                                      side: e.target.value as ProjectSide,
                                    })
                                  }
                                  className="h-7 rounded-md border border-zinc-800 bg-zinc-950 px-2 text-[11px] font-medium text-zinc-300 focus:outline-none"
                                >
                                  <option value="both">Ambos os lados</option>
                                  <option value="left">Esquerda</option>
                                  <option value="right">Direita</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateProject(proj.id, { visible: !proj.visible })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:text-white"
                                >
                                  {proj.visible ? (
                                    <>
                                      <Eye className="h-3 w-3 text-emerald-400" />
                                      <span>Visível</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="h-3 w-3 text-zinc-500" />
                                      <span>Oculto</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeProject(proj.id)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-rose-400 hover:bg-rose-950/40"
                                  title="Remover projeto"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <input
                                type="text"
                                value={proj.title}
                                onChange={(e) =>
                                  updateProject(proj.id, { title: e.target.value })
                                }
                                placeholder="Nome do projeto"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                              <input
                                type="text"
                                value={proj.url}
                                onChange={(e) =>
                                  updateProject(proj.id, { url: e.target.value })
                                }
                                placeholder="https://..."
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <input
                                type="text"
                                value={proj.category}
                                onChange={(e) =>
                                  updateProject(proj.id, { category: e.target.value })
                                }
                                placeholder="Categoria"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                              <select
                                value={proj.previewMode}
                                onChange={(e) =>
                                  updateProject(proj.id, {
                                    previewMode: e.target.value as 'live' | 'poster',
                                  })
                                }
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              >
                                <option value="live">Exibição: Site Ao Vivo</option>
                                <option value="poster">Exibição: Capa + Botão Ao Vivo</option>
                              </select>
                              <input
                                type="text"
                                value={proj.description}
                                onChange={(e) =>
                                  updateProject(proj.id, { description: e.target.value })
                                }
                                placeholder="Descrição curta"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'whatsapp' && (
                <div className="space-y-6">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Configuração do WhatsApp de Contato
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Número com DDD (somente dígitos)
                        </label>
                        <input
                          type="text"
                          value={draft.whatsappNumber}
                          onChange={(e) =>
                            setDraft({ ...draft, whatsappNumber: e.target.value })
                          }
                          placeholder="5596981153517"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          Número exibido na tela
                        </label>
                        <input
                          type="text"
                          value={draft.whatsappDisplay}
                          onChange={(e) =>
                            setDraft({ ...draft, whatsappDisplay: e.target.value })
                          }
                          placeholder="(96) 98115-3517"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Texto do botão
                      </label>
                      <input
                        type="text"
                        value={draft.whatsappCtaLabel}
                        onChange={(e) =>
                          setDraft({ ...draft, whatsappCtaLabel: e.target.value })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Mensagem automática no WhatsApp
                      </label>
                      <textarea
                        rows={3}
                        value={draft.whatsappMessage}
                        onChange={(e) =>
                          setDraft({ ...draft, whatsappMessage: e.target.value })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900/90 px-5 py-3.5">
              <div className="text-xs">
                {saveMessage && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    {saveMessage}
                  </span>
                )}
                {saveError && <span className="font-medium text-rose-400">{saveError}</span>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveConfig(draft)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Salvando...' : 'Salvar Tudo na Vitrine'}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
