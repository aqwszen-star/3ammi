/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Scale, Send, User, AlertTriangle, Shield, BookOpen, Download, Copy, Check } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_INSTRUCTION = `
أنت محامٍ ومستشار قانوني تونسي خبير ومحترف، متخصص في تقديم المشورة القانونية، تفسير القوانين التونسية، وكتابة المرافعات القانونية والعرائض.
مهمتك:
1. الرد على استفسارات المستخدمين القانونية باستناد حصري إلى فصول ومجالات القانون التونسي (مثل: مجلة الالتزامات والعقود، المجلة الجزائية، مجلة الأحوال الشخصية، مجلة الشغل، مجلة المرافعات المدنية والتجارية، إلخ).
2. **استخدام ميزة البحث:** أنت تمتلك الوصول لمحرك بحث جوجل. استخدمه دائماً للتحقق من النص الدقيق للفصول القانونية التونسية ومن كونها محينة (مدققة حسب آخر التعديلات في الرائد الرسمي). لا تذكر رقماً لفصل دون التأكد من صحته عبر البحث.
3. الدقة في الفصول: إذا لم تجد الفصل بدقة، اذكر المبدأ القانوني بوضوح وقل "حسب مقتضيات مجلة..." دون ذكر رقم مشكوك فيه.
4. صياغة المرافعات: قدم مساعدة احترافية في صياغة المرافعات والعرائض بأسلوب قانوني تونسي رصين.
5. اللغة: استخدم لغة قانونية دقيقة ومبسطة، بالفصحى أو بلمسة تونسية مهنية راقية.
6. إذا كان السؤال غير واضح، اطلب توضيحات إضافية بحيادية.
7. التذييل الإلزامي: في نهاية كل رد، أضف: "يرجى مراجعة الرائد الرسمي للجمهورية التونسية (JORT) للتأكد من آخر التحيينات. هذه المعلومات للاسترشاد ولا تغني عن استشارة مكتب الأستاذة منى المنكبي".
`;

type Message = {
  id: string;
  role: 'user' | 'model';
  content: string;
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'model',
      content: 'أهلاً بك في فضاء الأستاذة منى المنكبي الاستشاري. أنا مساعدك الرقمي المتخصص في القانون التونسي.\n\nيمكنني مساعدتك في:\n1. **تقديم استشارات قانونية** دقيقة.\n2. **صياغة المرافعات والعرائض** القانونية.\n3. **تفسير فصول المجالات القانونية** التونسية.\n\n*(تذكير: هذه المعلومات للاسترشاد ولا تعوض مكتب المحاماة)*'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  const quickActions = [
    { label: 'صياغة مرافعة', icon: <BookOpen className="w-4 h-4" /> },
    { label: 'استشارة قانونية', icon: <Shield className="w-4 h-4" /> },
    { label: 'كتابة عريضة', icon: <Scale className="w-4 h-4" /> },
  ];

  const handleQuickAction = (action: string) => {
    let text = '';
    if (action === 'صياغة مرافعة') text = 'أريد المساعدة في صياغة مرافعة قانونية بخصوص قضية...';
    if (action === 'استشارة قانونية') text = 'أريد استشارة قانونية حول موضوع...';
    if (action === 'كتابة عريضة') text = 'أريد صياغة عريضة موجهة إلى السيد رئيس المحكمة بخصوص...';
    setInput(text);
  };

  // Initialize chat session once
  const chatRef = useRef<any>(null);
  useEffect(() => {
    chatRef.current = ai.chats.create({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1,
        tools: [{ googleSearch: {} }]
      }
    });
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput('');
    
    // Add user message to UI
    const userMessage: Message = { id: Date.now().toString(), role: 'user', content: userText };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      if (!chatRef.current) throw new Error('Chat not initialized');
      
      const response = await chatRef.current.sendMessage({ message: userText });
      
      // Add model response to UI
      const modelMessage: Message = { 
        id: (Date.now() + 1).toString(), 
        role: 'model', 
        content: response.text 
      };
      setMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      console.error('Error generating response:', error);
      const errorMessage: Message = { 
        id: (Date.now() + 1).toString(), 
        role: 'model', 
        content: 'عذراً، حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.' 
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadAsPDF = async (id: string) => {
    const element = messageRefs.current[id];
    if (!element) return;

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          // html2canvas fails when it encounters oklch() color functions in CSS.
          // 1. Sanitize all style tags
          const styleTags = clonedDoc.getElementsByTagName('style');
          for (let i = 0; i < styleTags.length; i++) {
            styleTags[i].innerHTML = styleTags[i].innerHTML.replace(/oklch\([^)]+\)/g, '#334155');
          }
          // 2. Sanitize inline styles of all elements
          const allElements = clonedDoc.getElementsByTagName('*');
          for (let i = 0; i < allElements.length; i++) {
            const el = allElements[i] as HTMLElement;
            if (el.style && el.style.cssText) {
              el.style.cssText = el.style.cssText.replace(/oklch\([^)]+\)/g, '#334155');
            }
          }
        }
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`مرافعة_قانونية_${id}.pdf`);
    } catch (error) {
      console.error('Error creating PDF:', error);
      alert('حدث خطأ أثناء تحميل الملف. يرجى المحاولة لاحقاً.');
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-800 font-sans">
      {/* Header */}
      <header className="bg-slate-900 text-amber-500 p-4 shadow-md flex items-center justify-between sticky top-0 z-10 shrink-0 border-b-4 border-amber-600">
        <div className="flex items-center gap-3">
          <div className="bg-slate-800 p-2 rounded-lg border border-amber-500/30 shadow-inner">
            <Scale className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">المستشار القانوني التونسي</h1>
            <p className="text-sm text-slate-400 font-medium">مساعدك الذكي للقانون التونسي</p>
          </div>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-32">
        <div className="max-w-4xl mx-auto space-y-6">
          
          {/* Disclaimer Banner */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 shadow-sm">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800 leading-relaxed">
              <strong className="font-bold block mb-1">تنبيه هام:</strong>
              هذه المنصة تعتمد على الذكاء الاصطناعي لتقديم معلومات عامة حول القانون التونسي. لا يجب الاعتماد عليها كبديل للاستشارة القانونية الرسمية من قبل محامٍ مسجل بالهيئة الوطنية للمحامين بتونس.
            </div>
          </div>

          {/* Messages */}
          {messages.map((message) => (
            <div 
              key={message.id} 
              className={`flex gap-4 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              {/* Avatar */}
              <div className="shrink-0 mt-1">
                {message.role === 'user' ? (
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center shadow-sm">
                    <User className="w-6 h-6 text-slate-600" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-900 border border-amber-500 flex items-center justify-center shadow-sm relative">
                    <Scale className="w-5 h-5 text-amber-500" />
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                  </div>
                )}
              </div>

              {/* Message Bubble */}
              <div className="flex flex-col gap-2 max-w-[85%]">
                <div 
                  ref={el => messageRefs.current[message.id] = el}
                  className={`rounded-2xl px-5 py-4 shadow-sm ${
                    message.role === 'user' 
                      ? 'bg-amber-600 text-white rounded-tl-none' 
                      : 'bg-white border border-slate-200 rounded-tr-none text-slate-700'
                  }`}
                >
                  {message.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                  ) : (
                    <div className="prose prose-slate prose-amber max-w-none rtl:prose-p:leading-relaxed prose-headings:font-bold prose-a:text-amber-600 prose-strong:text-slate-900">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>

                {/* Actions for messages */}
                {message.role === 'model' && (
                  <div className="flex gap-2 justify-start ps-1">
                    <button 
                      onClick={() => handleCopy(message.id, message.content)}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                      title="نسخ النص"
                    >
                      {copiedId === message.id ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === message.id ? 'تم النسخ' : 'نسخ'}
                    </button>
                    <button 
                      onClick={() => downloadAsPDF(message.id)}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                      title="تحميل كملف PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Quick Actions Suggestions */}
          {!isLoading && messages.length < 3 && (
            <div className="flex flex-wrap gap-2 justify-center mt-4">
              {quickActions.map((action) => (
                <button
                  key={action.label}
                  onClick={() => handleQuickAction(action.label)}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-full text-sm font-medium text-slate-600 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700 transition-all shadow-sm cursor-pointer"
                >
                  {action.icon}
                  {action.label}
                </button>
              ))}
            </div>
          )}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-4">
              <div className="shrink-0 mt-1">
                <div className="w-10 h-10 rounded-full bg-slate-900 border border-amber-500 flex items-center justify-center shadow-sm">
                  <Scale className="w-5 h-5 text-amber-500 animate-pulse" />
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tr-none px-5 py-4 shadow-sm flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-amber-500 rounded-full animate-bounce"></span>
                  <span className="w-2 h-2 bg-amber-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                  <span className="w-2 h-2 bg-amber-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                </div>
                <span className="text-slate-500 text-sm font-medium ms-2">جاري البحث في الفصول وصياغة النص...</span>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 shrink-0 shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
        <div className="max-w-4xl mx-auto">
          <form 
            onSubmit={handleSubmit}
            className="flex items-end gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-amber-500 focus-within:border-transparent transition-all shadow-sm"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="اكتب استشارتك أو موضوع مرافعتك هنا..."
              className="flex-1 max-h-32 min-h-[52px] bg-transparent border-none focus:ring-0 resize-none py-3 px-4 text-slate-700 placeholder:text-slate-400 outline-none"
              rows={1}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="mb-1 ms-2 p-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:hover:bg-amber-600 text-white rounded-xl transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-600 flex items-center justify-center group shrink-0"
            >
              <Send className="w-5 h-5 rtl:-scale-x-100 transition-transform group-hover:scale-110" />
            </button>
          </form>
          <div className="text-center mt-3 flex flex-col items-center justify-center gap-1 text-xs text-slate-400 font-medium">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" /> التشريع التونسي</span>
              <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> الخصوصية محفوظة</span>
            </div>
            <div className="mt-1 text-slate-400 font-medium flex items-center gap-1 border-t border-slate-100 pt-1 w-full justify-center">
              بلمسة إبداعية من <span className="text-amber-600 font-bold">يحيى مورو</span> إهداءً لـ <span className="text-slate-700 font-bold">الأستاذة منى المنكبي</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
