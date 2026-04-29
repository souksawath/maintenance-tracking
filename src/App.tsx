/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy, 
  Timestamp, 
  serverTimestamp 
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  LayoutDashboard, 
  ListTodo, 
  PlusCircle, 
  LogOut, 
  Search, 
  Filter, 
  Download, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Wrench, 
  RefreshCw, 
  PaintBucket, 
  MoreHorizontal,
  ChevronRight,
  ChevronLeft,
  Camera,
  Image as ImageIcon,
  Loader2,
  Calendar,
  User as UserIcon,
  MapPin,
  Edit2,
  Trash2
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO, getYear, getMonth } from 'date-fns';

import { auth, db, signInWithGoogle, logOut, handleFirestoreError, OperationType } from './lib/firebase';
import { MaintenanceRecord, TaskType, MaintenanceStatus, MaintenanceFilter } from './types';

// Constants
const TASK_TYPES: TaskType[] = ['ສ້ອມແປງ', 'ປ່ຽນຖ່າຍ', 'ທາສີ', 'ອື່ນໆ'];
const STATUSES: MaintenanceStatus[] = ['ກຳລັງດຳເນີນການ', 'ສຳເລັດແລ້ວ', 'ຍົກເລີກ'];
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'records' | 'add'>('dashboard');
  const [selectedRecord, setSelectedRecord] = useState<MaintenanceRecord | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filter, setFilter] = useState<MaintenanceFilter>({ taskType: 'All' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: 'startDate' | 'location' | 'taskType', direction: 'asc' | 'desc' }>({ 
    key: 'startDate', 
    direction: 'desc' 
  });

  // Form State
  const [formData, setFormData] = useState<Partial<MaintenanceRecord>>({
    location: '',
    taskType: 'ສ້ອມແປງ',
    customTaskType: '',
    startDate: new Date().toISOString().split('T')[0],
    responsiblePerson: '',
    status: 'ກຳລັງດຳເນີນການ',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'maintenance_records'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...docData,
          startDate: docData.startDate?.toDate().toISOString() || '',
          endDate: docData.endDate?.toDate().toISOString() || '',
          createdAt: docData.createdAt?.toDate().toISOString() || '',
          updatedAt: docData.updatedAt?.toDate().toISOString() || '',
        } as MaintenanceRecord;
      });
      setRecords(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'maintenance_records');
    });

    return () => unsubscribe();
  }, [user]);

  const filteredRecords = useMemo(() => {
    const filtered = records.filter(record => {
      const matchesSearch = 
        record.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        record.responsiblePerson.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (record.customTaskType && record.customTaskType.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesType = filter.taskType === 'All' || record.taskType === filter.taskType;
      
      const recordDate = parseISO(record.startDate);
      const matchesMonth = filter.month === undefined || getMonth(recordDate) === filter.month;
      const matchesYear = filter.year === undefined || getYear(recordDate) === filter.year;
      const matchesResponsible = !filter.responsiblePerson || record.responsiblePerson === filter.responsiblePerson;

      return matchesSearch && matchesType && matchesMonth && matchesYear && matchesResponsible;
    });

    return [...filtered].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      
      if (!aValue || !bValue) return 0;
      
      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [records, searchQuery, filter, sortConfig]);

  const stats = useMemo(() => {
    const completed = records.filter(r => r.status === 'ສຳເລັດແລ້ວ').length;
    const inProgress = records.filter(r => r.status === 'ກຳລັງດຳເນີນການ').length;
    const cancelled = records.filter(r => r.status === 'ຍົກເລີກ').length;
    
    const typeDistribution = TASK_TYPES.map(type => ({
      name: type,
      value: records.filter(r => r.taskType === type).length
    }));

    const statusData = [
      { name: 'ສຳເລັດແລ້ວ', value: completed, color: '#10b981' },
      { name: 'ກຳລັງດຳເນີນການ', value: inProgress, color: '#3b82f6' },
      { name: 'ຍົກເລີກ', value: cancelled, color: '#ef4444' },
    ];

    // Monthly data for last 6 months
    const laoMonths = ['ມ.ກ', 'ກ.ພ', 'ມ.ນ', 'ເມ.ສ', 'ພ.ພ', 'ມິ.ນ', 'ກ.ລ', 'ສ.ຫ', 'ກ.ຍ', 'ຕ.ລ', 'ພ.ຈ', 'ທ.ວ'];
    const monthlyData = Array.from({ length: 6 }).map((_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      const monthDisplay = laoMonths[getMonth(d)];
      const count = records.filter(r => {
        const rDate = parseISO(r.startDate);
        return getMonth(rDate) === getMonth(d) && getYear(rDate) === getYear(d);
      }).length;
      return { month: monthDisplay, count };
    });

    return { total: records.length, completed, inProgress, cancelled, typeDistribution, statusData, monthlyData };
  }, [records]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'before' | 'after') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1.5 * 1024 * 1024) {
        alert('ຂະໜາດໄຟລ໌ໃຫຍ່ເກີນໄປ. ກະລຸນາເລືອກຮູບພາບທີ່ມີຂະໜາດນ້ອຍກວ່າ 1.5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          [type === 'before' ? 'photoBefore' : 'photoAfter']: reader.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSubmitting(true);

    try {
      const data = {
        ...formData,
        startDate: Timestamp.fromDate(parseISO(formData.startDate as string)),
        endDate: formData.endDate ? Timestamp.fromDate(parseISO(formData.endDate)) : null,
        userId: user.uid,
        updatedAt: serverTimestamp(),
      };

      if (selectedRecord) {
        await updateDoc(doc(db, 'maintenance_records', selectedRecord.id), {
          ...data,
          createdAt: Timestamp.fromDate(parseISO(selectedRecord.createdAt)),
        });
      } else {
        await addDoc(collection(db, 'maintenance_records'), {
          ...data,
          createdAt: serverTimestamp(),
        });
      }

      setActiveTab('records');
      setFormData({
        location: '',
        taskType: 'ສ້ອມແປງ',
        customTaskType: '',
        startDate: new Date().toISOString().split('T')[0],
        responsiblePerson: '',
        status: 'ກຳລັງດຳເນີນການ',
      });
      setSelectedRecord(null);
    } catch (error) {
      console.error('Error saving record:', error);
      handleFirestoreError(error, selectedRecord ? OperationType.UPDATE : OperationType.CREATE, 'maintenance_records');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (record: MaintenanceRecord) => {
    setSelectedRecord(record);
    setFormData({
      location: record.location,
      taskType: record.taskType,
      customTaskType: record.customTaskType || '',
      startDate: record.startDate.split('T')[0],
      endDate: record.endDate ? record.endDate.split('T')[0] : '',
      responsiblePerson: record.responsiblePerson,
      status: record.status,
      photoBefore: record.photoBefore,
      photoAfter: record.photoAfter,
    });
    setActiveTab('add');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('ທ່ານແນ່ໃຈຫຼືບໍ່ວ່າຕ້ອງການລຶບຂໍ້ມູນນີ້?')) return;
    try {
      await deleteDoc(doc(db, 'maintenance_records', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `maintenance_records/${id}`);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#f1f5f9] text-[#1e293b]">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-slate-200 border-t-yellow-500 rounded-full animate-spin"></div>
          <Wrench className="absolute inset-0 m-auto text-[#0f172a]" size={24} />
        </div>
        <p className="mt-6 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">ກຳລັງເລີ່ມລະບົບ...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#0f172a] p-6 text-white text-center relative overflow-hidden">
        {/* Background Shapes for Geometric Balance */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-yellow-500/10 rounded-full blur-[120px]"></div>
        
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative z-10 space-y-10"
        >
          <div className="flex flex-col items-center">
            <div className="w-20 h-20 bg-yellow-500 flex items-center justify-center mb-6 shadow-[8px_8px_0px_#1e293b]">
              <Wrench className="w-10 h-10 text-[#0f172a]" />
            </div>
            <h1 className="text-3xl font-black tracking-tighter uppercase mb-2">
              Nam Emoun Dam <br />
              <span className="text-yellow-400 font-light">Registry System</span>
            </h1>
            <div className="h-1 w-20 bg-yellow-500 mx-auto"></div>
          </div>

          <div className="space-y-4 max-w-sm mx-auto">
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest leading-relaxed">
              ລະບົບຕິດຕາມການສ້ອມແປງ, ປ່ຽນຖ່າຍອຸປະກອນ ແລະ ທາສີ ຂອງເຂື່ອນໄຟຟ້ານໍ້າອີມູນ
            </p>
          </div>

          <button
            onClick={signInWithGoogle}
            className="flex items-center gap-4 bg-white text-[#0f172a] px-10 py-4 rounded font-black text-sm uppercase tracking-widest hover:bg-yellow-400 transition-all shadow-[6px_6px_0px_rgba(255,255,255,0.1)] hover:translate-x-[-2px] hover:translate-y-[-2px] active:translate-x-0 active:translate-y-0"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/02-google-right-arrow.svg" className="w-6 h-6" alt="Google" referrerPolicy="no-referrer" />
            ສະເພາະເຈົ້າໜ້າທີ່ທີ່ກ່ຽວຂ້ອງ
          </button>

          <p className="text-[9px] text-slate-500 font-mono uppercase">ລຸ້ນ 2.4.0 • ລະບົບບໍລິຫານຊັບສິນວິສາຫະກິດ</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-[#1e293b] font-sans md:grid md:grid-cols-[240px_1fr] md:grid-rows-[72px_1fr] h-screen overflow-hidden">
      <header className="md:col-span-2 bg-[#0f172a] text-white flex items-center justify-between px-6 border-b-4 border-yellow-500 z-50">
        <div>
          <h1 className="text-xl font-bold tracking-tight uppercase">
            Nam Emoun Dam <span className="text-yellow-400 font-light">Maintenance Tracker</span>
          </h1>
          <p className="text-[10px] opacity-70 uppercase tracking-[0.2em]">ລະບົບຕິດຕາມການສ້ອມແປງ ເຂື່ອນໄຟຟ້ານໍ້າອີມູນ</p>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => { setActiveTab('add'); setSelectedRecord(null); setFormData({ location: '', taskType: 'Repair', customTaskType: '', startDate: new Date().toISOString().split('T')[0], responsiblePerson: '', status: 'In Progress' }); }}
            className="bg-yellow-500 hover:bg-yellow-600 text-[#0f172a] px-4 py-2 rounded font-bold text-sm transition-colors hidden sm:block"
          >
            + ເພີ່ມວຽກໃໝ່
          </button>
          
          <div className="flex items-center gap-3 border-l border-slate-700 pl-4 h-8">
            <div className="flex flex-col items-end hidden sm:flex">
              <span className="text-[11px] font-bold uppercase tracking-wider">{user.displayName}</span>
              <span className="text-[9px] opacity-50 uppercase">{user.email}</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs">
              {user.displayName?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
            </div>
            <button
              onClick={logOut}
              className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col bg-white border-r border-slate-200 p-6 overflow-y-auto">
        <nav className="flex flex-col gap-2 mb-8">
          <SidebarNavButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard size={18} />} label="ແຜງຄວບຄຸມ" />
          <SidebarNavButton active={activeTab === 'records'} onClick={() => setActiveTab('records')} icon={<ListTodo size={18} />} label="ບັນທຶກການສ້ອມແປງ" />
        </nav>

        <div className="space-y-6 pt-6 border-t border-slate-100">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ລະບົບກອງຂໍ້ມູນ</h3>
          
          <div className="space-y-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-500 italic uppercase">ປະເພດວຽກ</label>
              <select 
                value={filter.taskType} 
                onChange={(e) => setFilter(prev => ({ ...prev, taskType: e.target.value as any }))}
                className="text-xs font-bold border border-slate-200 p-2 rounded bg-slate-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="All">ທັງໝົດ</option>
                {TASK_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-500 italic uppercase">ເດືອນ / ປີ</label>
              <div className="grid grid-cols-2 gap-1">
                <select 
                  value={filter.month ?? ''} 
                  onChange={(e) => setFilter(prev => ({ ...prev, month: e.target.value === '' ? undefined : parseInt(e.target.value) }))}
                  className="text-[10px] font-bold border border-slate-200 p-2 rounded bg-slate-50 focus:outline-none"
                >
                  <option value="">ເດືອນ</option>
                  {[
                    'ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ', 
                    'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ'
                  ].map((m, i) => (
                    <option key={i} value={i}>{m}</option>
                  ))}
                </select>
                <select 
                  value={filter.year ?? ''} 
                  onChange={(e) => setFilter(prev => ({ ...prev, year: e.target.value === '' ? undefined : parseInt(e.target.value) }))}
                  className="text-[10px] font-bold border border-slate-200 p-2 rounded bg-slate-50 focus:outline-none"
                >
                  <option value="">ປີ</option>
                  {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
          </div>
          
          <button 
            onClick={() => setFilter({ taskType: 'All' })}
            className="w-full text-center text-[10px] font-bold text-slate-400 hover:text-red-500 uppercase tracking-tighter"
          >
            ລ້າງການກອງທັງໝົດ
          </button>
        </div>

        <div className="mt-auto pt-6 border-t border-slate-100 space-y-1">
          <p className="text-[9px] text-slate-400 uppercase tracking-tight">ສະຖານະລະບົບ: <span className="text-emerald-500 font-bold">ອອນໄລນ໌</span></p>
          <p className="text-[9px] text-slate-400 uppercase tracking-tight">ອັບເດດຫຼ້າສຸດ: {format(new Date(), 'HH:mm')}</p>
        </div>
      </aside>

      {/* Mobile Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 flex justify-around items-center z-50">
        <MobileNavButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard size={24} />} />
        <MobileNavButton active={activeTab === 'records'} onClick={() => setActiveTab('records')} icon={<ListTodo size={24} />} />
        <MobileNavButton active={activeTab === 'add'} onClick={() => { setActiveTab('add'); setSelectedRecord(null); setFormData({ location: '', taskType: 'Repair', customTaskType: '', startDate: new Date().toISOString().split('T')[0], responsiblePerson: '', status: 'In Progress' }); }} icon={<PlusCircle size={24} />} />
      </div>

      <main className="md:h-full overflow-y-auto p-6 md:p-8 space-y-8 scrollbar-hide">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8 pb-10"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="ວຽກທັງໝົດ" value={stats.total} icon={<ListTodo size={24} />} colorClass="border-blue-500" />
                <StatCard label="ກຳລັງດຳເນີນການ" value={stats.inProgress} icon={<Clock size={24} />} colorClass="border-yellow-500" />
                <StatCard label="ສຳເລັດແລ້ວ" value={stats.completed} icon={<CheckCircle2 size={24} />} colorClass="border-emerald-500" />
                <StatCard label="ຍົກເລີກ" value={stats.cancelled} icon={<XCircle size={24} />} colorClass="border-rose-500" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white p-6 rounded border border-slate-200 theme-shadow">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xs font-black uppercase tracking-widest text-slate-400">ການແຈກຢາຍການບຳລຸງຮັກສາລາຍເດືອນ</h2>
                  </div>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 10, fontWeight: 700 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 10 }} />
                        <Tooltip 
                          cursor={{ fill: '#f8fafc' }}
                          contentStyle={{ borderRadius: '4px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                        />
                        <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} barSize={30} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-6 rounded border border-slate-200 theme-shadow">
                  <h2 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-8">ໝວດໝູ່ໜ້າວຽກ</h2>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stats.typeDistribution}
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={8}
                          dataKey="value"
                        >
                          {stats.typeDistribution.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded border border-slate-200 theme-shadow">
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-50">
                  <h2 className="text-xs font-black uppercase tracking-widest text-slate-400">ກິດຈະກຳການບຳລຸງຮັກສາຫຼ້າສຸດ</h2>
                  <button onClick={() => setActiveTab('records')} className="text-[10px] text-blue-600 hover:underline flex items-center gap-1 font-black uppercase">
                    ເບິ່ງທັງໝົດ <ChevronRight size={14} />
                  </button>
                </div>
                <div className="space-y-3">
                  {records.slice(0, 5).map(record => (
                    <div key={record.id} className="flex items-center gap-4 p-3 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0">
                      <div className={`p-2 rounded ${
                        record.status === 'ສຳເລັດແລ້ວ' ? 'bg-emerald-50 text-emerald-600' :
                        record.status === 'ກຳລັງດຳເນີນການ' ? 'bg-yellow-50 text-yellow-600' : 'bg-slate-50 text-slate-400'
                      }`}>
                        {getIconForType(record.taskType)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-[13px] text-slate-800 truncate uppercase tracking-tight">{record.location}</h4>
                        <div className="flex items-center gap-3 text-[10px] text-slate-400 font-bold uppercase tracking-tighter">
                          <span className="flex items-center gap-1"><UserIcon size={12} /> {record.responsiblePerson}</span>
                          <span className="flex items-center gap-1"><Calendar size={12} /> {format(parseISO(record.startDate), 'dd/MM/yyyy')}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={record.status} />
                      </div>
                    </div>
                  ))}
                  {records.length === 0 && (
                    <div className="text-center py-12 text-slate-300">
                      <p className="text-xs font-bold uppercase tracking-widest">ບໍ່ມີຂໍ້ມູນໃນປັດຈຸບັນ</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'records' && (
            <motion.div 
              key="records" 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex-1 w-full max-w-md relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    placeholder="ຊອກຫາດ້ວຍສະຖານທີ່ ຫຼື ຜູ້ຮັບຜິດຊອບ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold text-xs"
                  />
                </div>
                
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ຈັດຮຽງດ້ວຍ:</span>
                  <select 
                    value={sortConfig.key}
                    onChange={(e) => setSortConfig(prev => ({ ...prev, key: e.target.value as any }))}
                    className="text-[10px] font-bold border border-slate-200 p-2 rounded bg-white uppercase"
                  >
                    <option value="startDate">ວັນທີ</option>
                    <option value="location">ສະຖານທີ່</option>
                    <option value="taskType">ປະເພດ</option>
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded overflow-hidden theme-shadow">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="data-table-header">
                      <tr>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ສະຖານທີ່</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ປະເພດວຽກ</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ຜູ້ຮັບຜິດຊອບ</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ວັນທີ</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ສະຖານະ</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">ຮູບພາບ</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-right">ຈັດການ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRecords.map(record => (
                        <tr key={record.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-6 py-4">
                            <span className="font-bold text-xs text-slate-800 uppercase tracking-tight">{record.location}</span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase italic">
                              {getIconForType(record.taskType)}
                              {record.taskType === 'Other' ? record.customTaskType : record.taskType}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-xs font-bold text-slate-600">{record.responsiblePerson}</td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[10px] font-bold text-slate-600 font-mono">{format(parseISO(record.startDate), 'dd/MM/yyyy')}</span>
                              {record.endDate && <span className="text-[9px] text-slate-400 font-mono italic">ເຖິງ {format(parseISO(record.endDate), 'dd/MM/yyyy')}</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={record.status} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-1">
                              {record.photoBefore && (
                                <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 overflow-hidden cursor-zoom-in group-hover:scale-110 transition-transform">
                                  <img src={record.photoBefore} alt="Before" className="w-full h-full object-cover" />
                                </div>
                              )}
                              {record.photoAfter && (
                                <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 overflow-hidden cursor-zoom-in group-hover:scale-110 transition-transform">
                                  <img src={record.photoAfter} alt="After" className="w-full h-full object-cover" />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => handleEdit(record)}
                                className="p-1.5 text-blue-500 hover:bg-blue-50 rounded"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => handleDelete(record.id)}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                {filteredRecords.length === 0 && (
                  <div className="text-center py-20 text-slate-300 italic text-sm">
                    ບໍ່ມີຜົນການຄົ້ນຫາສຳລັບການກອງນີ້
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'add' && (
            <motion.div 
              key="add"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-white rounded border border-slate-200 overflow-hidden theme-shadow mb-10">
                <div className="bg-[#0f172a] px-8 py-6 text-white border-b-4 border-yellow-500">
                  <h2 className="text-xl font-bold uppercase tracking-tight">
                    {selectedRecord ? 'ສັງແກ້ໄຂຂໍ້ມູນ' : 'ບັນທຶກວຽກໃໝ່'}
                  </h2>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">ຟອມບັນທຶກຂໍ້ມູນການບຳລຸງຮັກສາ</p>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-10">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div className="space-y-6">
                      <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-600 flex items-center gap-2 mb-4">
                        <MapPin size={14} /> ຂໍ້ມູນເບື້ອງຕົ້ນ
                      </h3>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ສະຖານທີ່</label>
                        <input
                          required
                          value={formData.location}
                          onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                          placeholder="ລະບຸສະຖານທີ່ ຫຼື ຈຸດທີ່ສ້ອມແປງ..."
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ປະເພດວຽກ</label>
                        <div className="grid grid-cols-2 gap-2">
                          {TASK_TYPES.map(type => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setFormData(prev => ({ ...prev, taskType: type }))}
                              className={`p-3 rounded border font-bold text-[10px] uppercase transition-all ${
                                formData.taskType === type 
                                  ? 'bg-blue-600 border-blue-600 text-white' 
                                  : 'bg-white border-slate-200 text-slate-400 hover:border-slate-400'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>

                      {formData.taskType === 'Other' && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="space-y-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ລະບຸໜ້າວຽກອື່ນໆ</label>
                          <input
                            required
                            value={formData.customTaskType}
                            onChange={(e) => setFormData(prev => ({ ...prev, customTaskType: e.target.value }))}
                            placeholder="ພິມໜ້າວຽກເຂົ້າເອງ..."
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          />
                        </motion.div>
                      )}
                    </div>

                    <div className="space-y-6">
                      <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-600 flex items-center gap-2 mb-4">
                        <Clock size={14} /> ຄວາມຮັບຜິດຊອບ ແລະ ສະຖານະ
                      </h3>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ຜູ້ຮັບຜິດຊອບ</label>
                        <input
                          required
                          value={formData.responsiblePerson}
                          onChange={(e) => setFormData(prev => ({ ...prev, responsiblePerson: e.target.value }))}
                          placeholder="ຊື່ວິສະວະກອນ ຫຼື ພະນັກງານ..."
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ວັນທີເລີ່ມ</label>
                          <input
                            type="date"
                            required
                            value={formData.startDate}
                            onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-xs focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ວັນທີສິ້ນສຸດ</label>
                          <input
                            type="date"
                            value={formData.endDate || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-bold text-xs focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ສະຖານະ</label>
                        <select
                          value={formData.status}
                          onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded font-black text-xs uppercase text-slate-700 outline-none"
                        >
                          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6 pt-10 border-t border-slate-100">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-600 flex items-center gap-2 mb-4">
                      <Camera size={14} /> ຮູບພາບປະກອບ
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ກ່ອນການປັບປຸງ</label>
                        <div className="relative aspect-video bg-slate-50 border border-slate-200 rounded flex flex-col items-center justify-center overflow-hidden hover:bg-slate-100 transition-colors cursor-pointer group">
                          {formData.photoBefore ? (
                            <>
                              <img src={formData.photoBefore} className="w-full h-full object-cover" alt="Before" referrerPolicy="no-referrer" />
                              <button 
                                type="button" 
                                onClick={() => setFormData(prev => ({ ...prev, photoBefore: undefined }))}
                                className="absolute top-2 right-2 p-1.5 bg-[#0f172a] text-white rounded opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          ) : (
                            <div className="flex flex-col items-center text-slate-300">
                              <ImageIcon size={32} className="mb-2 opacity-20" />
                              <span className="text-[10px] font-black uppercase">ກົດເພື່ອເລືອກຮູບພາບ</span>
                            </div>
                          )}
                          <input 
                            type="file" 
                            accept="image/*" 
                            capture="environment"
                            onChange={(e) => handleImageChange(e, 'before')}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ຫຼັງການປັບປຸງ</label>
                        <div className="relative aspect-video bg-slate-50 border border-slate-200 rounded flex flex-col items-center justify-center overflow-hidden hover:bg-slate-100 transition-colors cursor-pointer group">
                          {formData.photoAfter ? (
                            <>
                              <img src={formData.photoAfter} className="w-full h-full object-cover" alt="After" referrerPolicy="no-referrer" />
                              <button 
                                type="button" 
                                onClick={() => setFormData(prev => ({ ...prev, photoAfter: undefined }))}
                                className="absolute top-2 right-2 p-1.5 bg-[#0f172a] text-white rounded opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          ) : (
                            <div className="flex flex-col items-center text-slate-300">
                              <ImageIcon size={32} className="mb-2 opacity-20" />
                              <span className="text-[10px] font-black uppercase">ກົດເພື່ອເລືອກຮູບພາບ</span>
                            </div>
                          )}
                          <input 
                            type="file" 
                            accept="image/*" 
                            capture="environment"
                            onChange={(e) => handleImageChange(e, 'after')}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-10 flex gap-4">
                    <button
                      disabled={isSubmitting}
                      type="submit"
                      className="flex-1 flex items-center justify-center gap-2 bg-[#0f172a] text-white py-4 rounded font-black text-sm uppercase tracking-widest hover:bg-slate-800 transition-all border-b-4 border-yellow-500 active:translate-y-0.5 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="animate-spin" size={20} /> ກຳລັງດຳເນີນການ...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={20} /> {selectedRecord ? 'ອັບເດດຂໍ້ມູນ' : 'ຢືນຢັນການບັນທຶກ'}
                        </>
                      )}
                    </button>
                    {selectedRecord && (
                      <button
                        type="button"
                        onClick={() => { setActiveTab('records'); setSelectedRecord(null); }}
                        className="px-8 border border-slate-200 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-colors rounded"
                      >
                        ຍົກເລີກ
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// Sub-components
function SidebarNavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 px-4 py-3 rounded font-bold text-[11px] uppercase tracking-wider transition-all ${
        active 
          ? 'bg-blue-50 text-blue-700 border-r-4 border-blue-600' 
          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function MobileNavButton({ active, onClick, icon }: { active: boolean, onClick: () => void, icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`p-3 rounded-xl transition-all ${
        active ? 'bg-blue-50 text-blue-600 scale-110' : 'text-slate-400'
      }`}
    >
      {icon}
    </button>
  );
}

function StatCard({ label, value, icon, colorClass = "border-blue-500" }: { label: string, value: string | number, icon: React.ReactNode, colorClass?: string }) {
  return (
    <div className={`bg-white p-5 rounded border-l-4 ${colorClass} theme-shadow transition-transform hover:scale-[1.02]`}>
      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">{label}</p>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">{value}</h2>
        <div className="opacity-20">{icon}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: MaintenanceStatus }) {
  const styles = {
    'ສຳເລັດແລ້ວ': 'bg-emerald-100 text-emerald-700',
    'ກຳລັງດຳເນີນການ': 'bg-yellow-100 text-yellow-700',
    'ຍົກເລີກ': 'bg-rose-100 text-rose-700',
  };
  
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${styles[status]}`}>
      {status}
    </span>
  );
}

function getIconForType(type: TaskType) {
  switch (type) {
    case 'ສ້ອມແປງ': return <Wrench size={18} />;
    case 'ປ່ຽນຖ່າຍ': return <RefreshCw size={18} />;
    case 'ທາສີ': return <PaintBucket size={18} />;
    case 'ອື່ນໆ': return <MoreHorizontal size={18} />;
    default: return <Wrench size={18} />;
  }
}
