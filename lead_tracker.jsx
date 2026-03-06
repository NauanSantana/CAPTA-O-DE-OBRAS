import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, MapPin, User, Phone, ClipboardList, Search, Filter, 
  TrendingUp, PaintBucket, Calendar, CheckCircle2, Clock, 
  Trash2, Camera, Navigation, HardHat, Ruler, Briefcase, 
  X, Save, Loader2, MessageCircle, Calculator, ChevronRight,
  Download, Bell, Share2, DollarSign
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query } from 'firebase/firestore';

// --- Configuração Firebase ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'paint-leads-pro';

const App = () => {
  const [view, setView] = useState('dashboard');
  const [leads, setLeads] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstagio, setFilterEstagio] = useState('Todos');
  const [showCalc, setShowCalc] = useState(false);

  // --- Auth & Sync ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Erro na autenticação:", err);
      }
    };
    initAuth();
    const unsubscribeAuth = onAuthStateChanged(auth, setUser);
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const leadsCollection = collection(db, 'artifacts', appId, 'public', 'data', 'leads');
    const unsubscribe = onSnapshot(leadsCollection, 
      (snapshot) => {
        const leadsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setLeads(leadsData);
        setLoading(false);
      },
      (error) => {
        console.error("Erro ao buscar dados:", error);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user]);

  // --- Funções Principais ---
  const saveLead = async (formData) => {
    if (!user) return;
    try {
      const leadsCollection = collection(db, 'artifacts', appId, 'public', 'data', 'leads');
      if (formData.id) {
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'leads', formData.id);
        await updateDoc(docRef, { ...formData, ultimaAtualizacao: new Date().toISOString() });
      } else {
        await addDoc(leadsCollection, { 
          ...formData, 
          dataCaptacao: new Date().toISOString(),
          ultimaAtualizacao: new Date().toISOString()
        });
      }
      setView('list');
    } catch (err) {
      console.error("Erro ao salvar:", err);
    }
  };

  const sendWhatsApp = (number, message) => {
    const cleanNumber = number.replace(/\D/g, '');
    const url = `https://wa.me/55${cleanNumber}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const estagios = ['Fundação', 'Alvenaria', 'Reboco', 'Acabamento', 'Pintura', 'Finalizada'];
  const statusVenda = ['Lead', 'Orçamento Enviado', 'Vendido', 'Perdido'];

  // --- Componente: Calculadora de Tintas ---
  const PaintCalculator = () => {
    const [calc, setCalc] = useState({ area: '', demaos: 2, rendimento: 10 });
    const totalLatas = useMemo(() => {
      if (!calc.area || !calc.rendimento) return 0;
      const totalNecessario = (parseFloat(calc.area) * calc.demaos) / calc.rendimento;
      return (totalNecessario / 18).toFixed(1); // Base latão 18L
    }, [calc]);

    return (
      <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-2xl space-y-4">
        <div className="flex justify-between items-center border-b border-slate-700 pb-4">
          <h3 className="font-bold flex items-center gap-2"><Calculator className="text-blue-400" /> Calculadora de Tintas</h3>
          <button onClick={() => setShowCalc(false)}><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Área Total ($m^2$)</label>
            <input type="number" className="w-full bg-slate-800 border-none rounded-xl p-3 mt-1" value={calc.area} onChange={e => setCalc({...calc, area: e.target.value})} />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-400">Demãos</label>
            <input type="number" className="w-full bg-slate-800 border-none rounded-xl p-3 mt-1" value={calc.demaos} onChange={e => setCalc({...calc, demaos: e.target.value})} />
          </div>
        </div>
        <div className="bg-blue-600/20 border border-blue-500/30 p-4 rounded-2xl flex justify-between items-center">
          <div>
            <p className="text-xs text-blue-300">Estimativa (Latas 18L)</p>
            <p className="text-2xl font-black text-blue-400">{totalLatas} <span className="text-sm font-normal">unidades</span></p>
          </div>
          <PaintBucket className="w-8 h-8 text-blue-400 opacity-50" />
        </div>
        <p className="text-[10px] text-slate-500 italic text-center">*Cálculo baseado em rendimento médio de 10$m^2$/litro.</p>
      </div>
    );
  };

  const LeadForm = ({ editingLead = null }) => {
    const [formData, setFormData] = useState(editingLead || {
      nomeObra: '', endereco: '', responsavel: '', telefone: '', pintor: '', pintorTelefone: '',
      arquiteto: '', engenheiro: '', mestreObra: '', estagio: 'Reboco', status: 'Lead',
      valorEstimado: '', notas: '', foto: null
    });

    return (
      <div className="bg-white rounded-3xl shadow-xl p-6 max-w-4xl mx-auto mb-10 border border-slate-100 animate-in slide-in-from-bottom-4 duration-300">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-black flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Plus className="text-blue-600" /></div>
            {editingLead ? 'Editar Cadastro' : 'Nova Captação'}
          </h2>
          <button onClick={() => setView('list')} className="text-slate-300 hover:text-slate-600"><X /></button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-4 w-1 bg-blue-600 rounded-full"></div>
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Informações Gerais</h3>
            </div>
            
            <div className="space-y-4">
              <input 
                className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                placeholder="Identificação da Obra"
                value={formData.nomeObra}
                onChange={(e) => setFormData({...formData, nomeObra: e.target.value})}
              />
              <input 
                className="w-full p-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Endereço da Obra"
                value={formData.endereco}
                onChange={(e) => setFormData({...formData, endereco: e.target.value})}
              />
              <div className="grid grid-cols-2 gap-4">
                <select className="w-full p-4 bg-slate-50 border-none rounded-2xl font-bold text-slate-600" value={formData.estagio} onChange={e => setFormData({...formData, estagio: e.target.value})}>
                   {estagios.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="number" placeholder="Valor Estimado" className="w-full pl-9 p-4 bg-slate-50 border-none rounded-2xl outline-none" value={formData.valorEstimado} onChange={e => setFormData({...formData, valorEstimado: e.target.value})} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-8 mb-2">
              <div className="h-4 w-1 bg-green-500 rounded-full"></div>
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Equipe da Obra</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
               <input className="w-full p-3 bg-slate-50 rounded-xl" placeholder="Pintor" value={formData.pintor} onChange={e => setFormData({...formData, pintor: e.target.value})} />
               <input className="w-full p-3 bg-slate-50 rounded-xl" placeholder="Whats Pintor" value={formData.pintorTelefone} onChange={e => setFormData({...formData, pintorTelefone: e.target.value})} />
               <input className="w-full p-3 bg-slate-50 rounded-xl" placeholder="Arquiteto" value={formData.arquiteto} onChange={e => setFormData({...formData, arquiteto: e.target.value})} />
               <input className="w-full p-3 bg-slate-50 rounded-xl" placeholder="Engenheiro" value={formData.engenheiro} onChange={e => setFormData({...formData, engenheiro: e.target.value})} />
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
              <div className="h-4 w-1 bg-amber-500 rounded-full"></div>
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Anotações e Mídia</h3>
            </div>
            <textarea 
              className="w-full p-4 bg-slate-50 border-none rounded-2xl outline-none min-h-[160px]"
              placeholder="Preferência de cores, marcas, prazos ou qualquer detalhe relevante..."
              value={formData.notas}
              onChange={(e) => setFormData({...formData, notas: e.target.value})}
            ></textarea>
            
            <div className="bg-blue-50 border-2 border-dashed border-blue-200 rounded-2xl p-8 text-center cursor-pointer hover:bg-blue-100 transition-colors">
               <Camera className="w-10 h-10 text-blue-400 mx-auto mb-2" />
               <p className="text-sm font-bold text-blue-600">Registrar Fachada da Obra</p>
               <p className="text-[10px] text-blue-400 mt-1 uppercase">Clique para abrir câmera</p>
            </div>

            <button 
              onClick={() => saveLead(formData)}
              className="w-full bg-blue-600 text-white font-black py-5 rounded-2xl hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 flex items-center justify-center gap-3 uppercase tracking-widest"
            >
              <Save className="w-6 h-6" /> {editingLead ? 'Atualizar Dados' : 'Concluir Cadastro'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const StatCard = ({ label, value, icon: Icon, color }) => (
    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-50 flex items-center justify-between group hover:shadow-md transition-all">
      <div>
        <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-3xl font-black text-slate-800">{value}</h3>
      </div>
      <div className={`p-4 rounded-2xl ${color} text-white shadow-lg`}>
        <Icon className="w-6 h-6" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans pb-24 md:pb-0 flex">
      {/* Calculadora Flutuante */}
      {showCalc && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="w-full max-w-sm"><PaintCalculator /></div>
        </div>
      )}

      {/* Sidebar Desktop */}
      <nav className="hidden lg:flex flex-col w-80 bg-white h-screen fixed left-0 top-0 border-r border-slate-100 p-8">
        <div className="flex items-center gap-3 mb-12">
          <div className="bg-blue-600 p-3 rounded-2xl text-white shadow-xl shadow-blue-200">
            <PaintBucket className="w-6 h-6" />
          </div>
          <span className="font-black text-xl tracking-tighter">COR&OBRA <span className="text-blue-600">PRO</span></span>
        </div>
        
        <div className="space-y-2">
          <button onClick={() => setView('dashboard')} className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${view === 'dashboard' ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-50'}`}>
            <TrendingUp className="w-5 h-5" /> Dashboard
          </button>
          <button onClick={() => setView('list')} className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all ${view === 'list' ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-50'}`}>
            <ClipboardList className="w-5 h-5" /> Minhas Obras
          </button>
          <button onClick={() => setShowCalc(true)} className="w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold text-slate-400 hover:bg-slate-50 transition-all">
            <Calculator className="w-5 h-5" /> Calculadora
          </button>
        </div>

        <div className="mt-auto p-6 bg-slate-900 rounded-3xl text-white">
          <p className="text-xs font-bold text-slate-400 uppercase mb-4 tracking-widest">Pipe de Vendas</p>
          <div className="flex items-end gap-2 h-20">
             {[40, 70, 45, 90, 60].map((h, i) => (
               <div key={i} className="flex-1 bg-blue-500/20 rounded-t-lg relative group">
                 <div className="absolute bottom-0 w-full bg-blue-500 rounded-t-lg transition-all duration-700" style={{height: `${h}%`}}></div>
               </div>
             ))}
          </div>
          <p className="text-[10px] mt-4 text-slate-400">Conversão: <span className="text-green-400 font-bold">32% dos leads</span></p>
        </div>
      </nav>

      <main className="flex-1 lg:ml-80 p-6 lg:p-12">
        {/* Dashboard View */}
        {view === 'dashboard' && (
          <div className="space-y-10 animate-in fade-in duration-700">
            <header className="flex justify-between items-end">
              <div>
                <h2 className="text-4xl font-black text-slate-900 tracking-tight">Painel de Captação</h2>
                <p className="text-slate-400 font-medium">Foque nas obras que estão em estágio de pintura.</p>
              </div>
              <button onClick={() => setView('add')} className="hidden md:flex bg-blue-600 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-blue-200 hover:-translate-y-1 transition-all gap-3 uppercase text-sm tracking-widest">
                <Plus className="w-5 h-5" /> Nova Obra
              </button>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
              <StatCard label="Captações" value={leads.length} icon={Navigation} color="bg-blue-600" />
              <StatCard label="Pintura/Acab." value={leads.filter(l => l.estagio === 'Pintura' || l.estagio === 'Acabamento').length} icon={PaintBucket} color="bg-amber-500" />
              <StatCard label="Vendas Fechadas" value={leads.filter(l => l.status === 'Vendido').length} icon={CheckCircle2} color="bg-green-500" />
              <StatCard label="Volume Orçado" value={`R$ ${leads.reduce((acc, curr) => acc + (parseFloat(curr.valorEstimado) || 0), 0).toLocaleString()}`} icon={DollarSign} color="bg-indigo-600" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white p-8 rounded-[40px] shadow-sm border border-slate-50">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-xl font-black flex items-center gap-3"><Bell className="text-blue-600" /> Obras Quentes (Retorno Hoje)</h3>
                  <button onClick={() => setView('list')} className="text-xs font-black text-blue-600 uppercase">Ver Todas</button>
                </div>
                <div className="space-y-4">
                  {leads.slice(0, 4).map(lead => (
                    <div key={lead.id} className="flex items-center justify-between p-5 bg-slate-50 rounded-3xl border border-transparent hover:border-blue-100 transition-all cursor-pointer group">
                      <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-blue-600 font-black shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                          {lead.nomeObra.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-black text-slate-800">{lead.nomeObra}</h4>
                          <p className="text-xs text-slate-400 font-medium flex items-center gap-1"><MapPin className="w-3 h-3" /> {lead.endereco}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-black uppercase bg-blue-100 text-blue-700 px-3 py-1.5 rounded-xl">{lead.estagio}</span>
                        <div className="flex gap-2 mt-2">
                          <button onClick={() => sendWhatsApp(lead.pintorTelefone || '', `Olá ${lead.pintor}, tudo bem? Aqui é o vendedor da loja de tintas. Gostaria de saber como está o andamento da obra ${lead.nomeObra}!`)} className="p-2 bg-green-100 text-green-600 rounded-lg"><MessageCircle className="w-4 h-4" /></button>
                          <button className="p-2 bg-blue-100 text-blue-600 rounded-lg"><ChevronRight className="w-4 h-4" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-indigo-600 p-8 rounded-[40px] text-white shadow-xl shadow-indigo-100 relative overflow-hidden">
                   <div className="relative z-10">
                     <h3 className="text-xl font-black mb-2">Dica de Especialista</h3>
                     <p className="text-indigo-100 text-sm leading-relaxed mb-6">"Pintores são seus maiores aliados. Ao cadastrar um pintor novo, envie uma tabela de preços exclusiva para ele no WhatsApp!"</p>
                     <button onClick={() => setShowCalc(true)} className="bg-white text-indigo-600 w-full py-4 rounded-2xl font-black flex items-center justify-center gap-2">
                        <Calculator className="w-5 h-5" /> Abrir Calculadora
                     </button>
                   </div>
                   <PaintBucket className="absolute -right-10 -bottom-10 w-40 h-40 text-white/10 rotate-12" />
                </div>
                
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
                   <h3 className="text-lg font-black mb-4">Exportar Leads</h3>
                   <p className="text-xs text-slate-400 mb-6 font-medium">Gere uma lista das obras captadas para enviar ao seu gerente ou imprimir roteiro.</p>
                   <button className="w-full flex items-center justify-center gap-2 py-4 border-2 border-slate-100 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-all uppercase text-xs tracking-widest">
                      <Download className="w-4 h-4" /> Baixar PDF Semanal
                   </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* List View */}
        {view === 'list' && (
          <div className="space-y-8 animate-in fade-in duration-500">
             <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                  <input 
                    placeholder="Buscar por obra, endereço ou nome do profissional..."
                    className="w-full pl-14 pr-6 py-5 bg-white border-none rounded-3xl shadow-sm outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <select className="bg-white px-8 py-5 rounded-3xl border-none shadow-sm font-black text-slate-600 outline-none" value={filterEstagio} onChange={e => setFilterEstagio(e.target.value)}>
                   <option value="Todos">Todos os Estágios</option>
                   {estagios.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {filteredLeads.map(lead => (
                  <div key={lead.id} className="bg-white rounded-[40px] p-2 border border-slate-50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
                     <div className="relative h-48 bg-slate-100 rounded-[34px] overflow-hidden mb-6">
                        {lead.foto ? (
                          <img src={lead.foto} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                             <PaintBucket className="w-12 h-12 mb-2" />
                             <span className="text-[10px] font-black uppercase tracking-widest">Sem foto</span>
                          </div>
                        )}
                        <div className="absolute top-4 left-4 flex gap-2">
                           <span className="bg-white/90 backdrop-blur px-3 py-1.5 rounded-xl text-[10px] font-black uppercase shadow-sm">{lead.status}</span>
                        </div>
                     </div>
                     <div className="px-6 pb-6">
                        <h4 className="text-xl font-black mb-1 text-slate-800">{lead.nomeObra}</h4>
                        <p className="text-xs text-slate-400 font-medium mb-6 flex items-center gap-1"><MapPin className="w-3 h-3" /> {lead.endereco}</p>
                        
                        <div className="grid grid-cols-2 gap-4 mb-8">
                           <div className="p-3 bg-slate-50 rounded-2xl">
                              <p className="text-[10px] font-black text-slate-300 uppercase mb-1">Pintor</p>
                              <p className="text-xs font-bold text-slate-700 truncate">{lead.pintor || '---'}</p>
                           </div>
                           <div className="p-3 bg-slate-50 rounded-2xl">
                              <p className="text-[10px] font-black text-slate-300 uppercase mb-1">Estágio</p>
                              <p className="text-xs font-bold text-blue-600 truncate">{lead.estagio}</p>
                           </div>
                        </div>

                        <div className="flex items-center gap-2">
                           <button 
                              onClick={() => sendWhatsApp(lead.pintorTelefone || '', `Olá! Tudo bem? Estou verificando o orçamento da obra ${lead.nomeObra}.`)}
                              className="flex-1 bg-green-50 text-green-600 py-3 rounded-2xl font-black text-xs flex items-center justify-center gap-2 hover:bg-green-100 transition-colors"
                           >
                              <MessageCircle className="w-4 h-4" /> WhatsApp
                           </button>
                           <button onClick={() => deleteLead(lead.id)} className="p-3 bg-red-50 text-red-400 rounded-2xl hover:bg-red-100 transition-colors"><Trash2 className="w-4 h-4"/></button>
                        </div>
                     </div>
                  </div>
                ))}
             </div>
          </div>
        )}

        {view === 'add' && <LeadForm />}
      </main>

      {/* Navegação Mobile */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-8 py-6 flex justify-between items-center z-50">
        <button onClick={() => setView('dashboard')} className={`flex flex-col items-center gap-1 ${view === 'dashboard' ? 'text-blue-600' : 'text-slate-300'}`}>
          <TrendingUp className="w-6 h-6" />
        </button>
        <button onClick={() => setShowCalc(true)} className="text-slate-300"><Calculator className="w-6 h-6" /></button>
        <button onClick={() => setView('add')} className="bg-blue-600 p-5 rounded-full text-white -mt-16 shadow-2xl shadow-blue-300 border-[6px] border-[#F8FAFC] animate-bounce">
          <Plus className="w-6 h-6" />
        </button>
        <button onClick={() => setView('list')} className={`flex flex-col items-center gap-1 ${view === 'list' ? 'text-blue-600' : 'text-slate-300'}`}>
          <ClipboardList className="w-6 h-6" />
        </button>
        <button className="text-slate-300"><User className="w-6 h-6" /></button>
      </nav>
    </div>
  );
};

export default App;
