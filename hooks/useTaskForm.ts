import { useEffect, useState } from 'react';
import { useAthar } from './useAthar';
export function useTaskForm(id: string) { const { data, updateTask } = useAthar(); const task = data.tasks.find(t => t.id === id); const [title, setTitle] = useState(task?.title || ''); const [note, setNote] = useState(task?.note || ''); const [due, setDue] = useState(task?.due ? task.due.slice(0, 16) : ''); const [error, setError] = useState('');
  useEffect(() => { if (!task) return; setTitle(task.title); setNote(task.note); if (task.due) { const d = new Date(task.due); const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); setDue(local.replace('T', ' ')); } else setDue(''); }, [task?.id]);
  const save = () => { if (!title.trim()) { setError('أدخل عنواناً للمهمة.'); return false; } const date = due.trim() ? new Date(due.trim().replace(' ', 'T')) : null; if (date && !Number.isFinite(date.getTime())) { setError('الموعد غير صالح. استخدم YYYY-MM-DD HH:mm.'); return false; } updateTask(id, { title: title.trim(), note, due: date?.toISOString() || null }); setError(''); return true; };
  return { task, title, setTitle, note, setNote, due, setDue, error, save };
}
