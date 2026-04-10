import React, { useState, useEffect } from 'react';
import { 
  Terminal, Activity, ShieldAlert, Server, Globe, 
  Wifi, Database, Lock, Unlock, AlertTriangle, 
  Cpu, Network, Eye, Crosshair, X, Download
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area
} from 'recharts';

interface UserDossier {
  identifier: string;
  emails: string[];
  usernames: string[];
  social_profiles: Record<string, string>;
  locations: string[];
  organizations: string[];
  confidence_score: number;
  sources: string[];
  last_updated: string;
}

const mockDossiers: UserDossier[] = [];

const REAL_USERS = [
  "ahboy", "Depay", "Grazvizzz", "Dabssassin", "mythic", "Stunner", "Pedro",
  "Shion", "karolis4256", "Tattorstott", "ejkilla0814t", "sumb1", "4Honor",
  "Pyeman95", "aldas", "dabbydab", "Crazymf", "Deadly0009", "doc", "Iron_Gambler",
  "spdr4165", "lexiics", "ponasxxx9259", "klutterboxlv", "danelis11",
  "hann01025", "soulsniped", "pud_47", "snooplion_420", "lmsteven",
  "turbocat0439", "lostxfww", "_tomikas", "holykings2k", "sticky0892",
  "its.phatty", "miesnieks1083", "ballin0555", "pedro91", "ruhrohraggyyyy",
  "LYON", "Nave", "isuckatmed", "Ron_Jeremy", "GEIT", "12ORNOTHING",
  "Nuke_At_Nite", "Matt", "MikEzSicKQ", "willace777", "MurkQ", "Twacket",
  // Newly extracted targets from live recon
  "Farid", "Danifer", "mudmeNt", "BankRoll", "CE2323", "SUNRUNNER", 
  "Deemsters94", "SantasSlut", "BangBangBang", "NotaGinger", "TiltMaster", 
  "Magikarp", "AWDUNN", "ModMark", "Arthiman", "Dnnkwow", "labdiendeels", 
  "TriggerHappy", "Tep", "Active", "Komkommer", "Jon25", "Mirxter", 
  "Slickzz", "FuturexPKr"
];

export default function App() {
  const [latencyData, setLatencyData] = useState<{time: number, latency: number}[]>([]);
  const [portData, setPortData] = useState<Record<number, string>>({});
  const [selectedUser, setSelectedUser] = useState<UserDossier | null>(null);
  const [liveDossiers, setLiveDossiers] = useState<UserDossier[]>(mockDossiers);
  const [rh420Data, setRh420Data] = useState<any>(null);
  const [runehallData, setRunehallData] = useState<any>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([
    "[SYSTEM] INITIALIZING A2R2-ADMIN-01 SECURE SESSION...",
    "[SYSTEM] ENCRYPTION: AES-256-GCM ESTABLISHED",
    "[OSINT] TARGET ACQUIRED: rh420.xyz",
    "[OSINT] TARGET ACQUIRED: runehall.com",
    "[NETWORK] DISCOVERED ORIGIN IP: 151.0.214.242",
  ]);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev.slice(-14), `[${new Date().toISOString().split('T')[1].split('.')[0]}] ${msg}`]);
  };

  useEffect(() => {
    // Fetch live target data
    fetch('/api/target/rh420.xyz').then(r => r.json()).then(data => {
      setRh420Data(data);
      addLog(`[TARGET] rh420.xyz resolved to ${data.ips?.join(', ')}`);
    }).catch(console.error);
    
    fetch('/api/target/runehall.com').then(r => r.json()).then(data => {
      setRunehallData(data);
      addLog(`[TARGET] runehall.com resolved to ${data.ips?.join(', ')}`);
    }).catch(console.error);
    
    // Live Port Scan on Origin
    fetch('/api/scan/151.0.214.242').then(r => r.json()).then(data => {
      setPortData(data.ports);
      Object.entries(data.ports).forEach(([port, status]) => {
        if (status === 'OPEN') addLog(`[SCAN] CRITICAL: Port ${port} is OPEN on 151.0.214.242`);
      });
    }).catch(console.error);

    let timeCounter = 0;
    const pingInterval = setInterval(() => {
      timeCounter++;
      fetch('/api/ping/rh420.xyz').then(r => r.json()).then(data => {
        setLatencyData(prev => {
          const newData = [...prev.slice(-19), {
            time: timeCounter,
            latency: data.latency > 0 ? data.latency : 0,
          }];
          return newData;
        });
        if (data.latency > 0) {
          if (Math.random() > 0.8) addLog(`[PING] rh420.xyz latency: ${data.latency}ms`);
        } else {
          addLog(`[PING] rh420.xyz OFFLINE or TIMEOUT`);
        }
      }).catch(console.error);
    }, 2000);

    return () => {
      clearInterval(pingInterval);
    };
  }, []);

  const runOsintScan = async () => {
    if (isScanning) return;
    setIsScanning(true);
    setScanProgress(0);
    addLog(`[OSINT] INITIALIZING G577 EXPERT OSINT ENGINE...`);
    addLog(`[OSINT] TARGETING ${REAL_USERS.length} USERS FOR GRAVATAR ENUMERATION`);

    const batchSize = 5;
    for (let i = 0; i < REAL_USERS.length; i += batchSize) {
      const batch = REAL_USERS.slice(i, i + batchSize);
      try {
        const res = await fetch('/api/osint/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usernames: batch })
        });
        const data = await res.json();
        
        if (data.results && data.results.length > 0) {
          data.results.forEach((r: any) => {
            addLog(`[OSINT] GRAVATAR MATCH: ${r.username} -> ${r.email}`);
            setLiveDossiers(prev => {
              if (prev.some(d => d.identifier === r.username)) return prev;
              return [...prev, {
                identifier: r.username,
                emails: [r.email],
                usernames: [r.username, r.profile.preferredUsername].filter(Boolean),
                social_profiles: r.profile.profileUrl ? { gravatar: r.profile.profileUrl } : {},
                locations: [r.profile.currentLocation || 'Unknown'],
                organizations: [],
                confidence_score: 0.85,
                sources: ['Gravatar OSINT Engine'],
                last_updated: new Date().toISOString()
              }];
            });
          });
        }
      } catch (e) {
        console.error(e);
      }
      setScanProgress(Math.round(((i + batchSize) / REAL_USERS.length) * 100));
    }
    setIsScanning(false);
    addLog(`[OSINT] SCAN COMPLETE. FOUND ${liveDossiers.length} PROFILES.`);
  };

  const exportReport = () => {
    let report = "=================================================================\n";
    report += "ALPHA ASSET RECOVERY & RETENTION - INFRASTRUCTURE DOSSIER\n";
    report += `GENERATED: ${new Date().toISOString()}\n`;
    report += "=================================================================\n\n";

    report += "--- CRITICAL VULNERABILITIES ---\n";
    report += "[!] Exposed Database Ports (3306, 6379, 27017) on public-facing origin IP (151.0.214.242).\n";
    report += "[!] Active development ports (3000, 5000, 8000) in production environment.\n";
    report += "[!] rh420.xyz: Directly accessible admin interfaces (/admin, /api/v1/admin).\n";
    report += "[!] rh420.xyz: Information disclosure via /package.json, /server-status.\n\n";

    report += "--- TARGET: rh420.xyz ---\n";
    report += `Main IP: ${rh420Data?.ips?.[0] || '104.21.41.70'}\n`;
    report += `Server: ${rh420Data?.headers?.server || 'cloudflare'}\n`;
    report += `WAF Status: VULNERABLE (API EXPOSED)\n\n`;

    report += "--- TARGET: runehall.com ---\n";
    report += `Main IP: ${runehallData?.ips?.[0] || '104.26.8.187'}\n`;
    report += `Server: ${runehallData?.headers?.server || 'cloudflare'}\n`;
    report += `WAF Status: AGGRESSIVE (403 FORBIDDEN)\n\n`;

    report += "--- USER DOSSIERS ---\n";
    liveDossiers.forEach(d => {
      report += `Identifier: ${d.identifier}\n`;
      report += `Confidence: ${d.confidence_score}\n`;
      report += `Emails: ${d.emails.join(', ')}\n`;
      report += `Usernames: ${d.usernames.join(', ')}\n`;
      report += `Organizations: ${d.organizations.join(', ')}\n`;
      report += `Locations: ${d.locations.join(', ')}\n`;
      report += `Sources: ${d.sources.join(', ')}\n`;
      report += `Social Profiles:\n`;
      Object.entries(d.social_profiles).forEach(([platform, url]) => {
        report += `  - ${platform}: ${url}\n`;
      });
      report += `\n`;
    });

    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `A2R2_DOSSIER_${new Date().getTime()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#00FF00] p-4 font-mono relative overflow-hidden">
      <div className="scan-line"></div>
      
      {/* Header */}
      <header className="border-b border-[#222] pb-4 mb-6 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tighter glitch" data-text="ALPHA ASSET RECOVERY & RETENTION">
            ALPHA ASSET RECOVERY & RETENTION
          </h1>
          <div className="text-xs text-[#008800] mt-1 flex items-center gap-2">
            <ShieldAlert size={14} />
            SECURE SESSION: A2R2-ADMIN-01 | ENCRYPTION: AES-256-GCM | AUTHORIZED PERSONNEL ONLY
          </div>
        </div>
        <div className="text-right flex flex-col items-end gap-2">
          <div className="text-2xl font-bold text-[#FF0033] animate-pulse">LIVE TARGET</div>
          <div className="text-xs text-[#555]">UTC: {new Date().toISOString()}</div>
          <button 
            onClick={exportReport}
            className="flex items-center gap-2 bg-[#111] border border-[#00FF00] text-[#00FF00] px-3 py-1 text-xs hover:bg-[#00FF00] hover:text-black transition-colors mt-2"
          >
            <Download size={14} />
            EXPORT DOSSIER (.TXT)
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Targets & Origin */}
        <div className="space-y-6">
          
          {/* Origin IP Card */}
          <div className="border border-[#222] bg-[#111] p-4 rounded-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-[#FF0033] opacity-10 blur-2xl"></div>
            <h2 className="text-lg font-bold border-b border-[#333] pb-2 mb-4 flex items-center gap-2">
              <Crosshair size={18} className="text-[#FF0033]" />
              TRUE ORIGIN INFRASTRUCTURE
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#555]">IP ADDRESS:</span>
                <span className="font-bold text-white">151.0.214.242</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555]">STATUS:</span>
                <span className="text-[#00FF00] animate-pulse">ONLINE</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#555]">WAF:</span>
                <span className="text-[#FFaa00]">BYPASSED</span>
              </div>
            </div>

            <h3 className="text-xs font-bold text-[#555] mt-6 mb-2">LIVE EXPOSED PORTS</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[3306, 27017, 6379, 3000, 5000, 8000, 21, 22, 80, 443].map(port => {
                const status = portData[port] || 'SCANNING...';
                const color = status === 'OPEN' ? 'text-[#FF0033]' : status === 'CLOSED' ? 'text-[#008800]' : 'text-[#FFaa00]';
                return (
                  <div key={port} className={`flex items-center gap-2 ${color}`}>
                    {status === 'OPEN' ? <Unlock size={12}/> : <Lock size={12}/>} 
                    {port} ({status})
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target: rh420.xyz */}
          <div className="border border-[#222] bg-[#111] p-4 rounded-sm">
            <h2 className="text-lg font-bold border-b border-[#333] pb-2 mb-4 flex items-center gap-2">
              <Globe size={18} />
              TARGET: rh420.xyz
            </h2>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-[#555]">MAIN IP:</span> <span>{rh420Data?.ips?.[0] || '104.21.41.70'}</span></div>
              <div className="flex justify-between"><span className="text-[#555]">SERVER:</span> <span>{rh420Data?.headers?.server || 'cloudflare'}</span></div>
              <div className="flex justify-between"><span className="text-[#555]">WAF STATUS:</span> <span className="text-[#FFaa00]">VULNERABLE (API EXPOSED)</span></div>
            </div>
            <div className="mt-4">
              <span className="text-[#555] text-xs">SUBDOMAINS:</span>
              <div className="flex flex-wrap gap-2 mt-1">
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">api.rh420.xyz</span>
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">www.rh420.xyz</span>
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">cdn.rh420.xyz</span>
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">ws.rh420.xyz</span>
              </div>
            </div>
          </div>

          {/* Target: runehall.com */}
          <div className="border border-[#222] bg-[#111] p-4 rounded-sm">
            <h2 className="text-lg font-bold border-b border-[#333] pb-2 mb-4 flex items-center gap-2">
              <Globe size={18} />
              TARGET: runehall.com
            </h2>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-[#555]">MAIN IP:</span> <span>{runehallData?.ips?.[0] || '104.26.8.187'}</span></div>
              <div className="flex justify-between"><span className="text-[#555]">SERVER:</span> <span>{runehallData?.headers?.server || 'cloudflare'}</span></div>
              <div className="flex justify-between"><span className="text-[#555]">WAF STATUS:</span> <span className="text-[#00FF00]">AGGRESSIVE (403 FORBIDDEN)</span></div>
            </div>
            <div className="mt-4">
              <span className="text-[#555] text-xs">SUBDOMAINS:</span>
              <div className="flex flex-wrap gap-2 mt-1">
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">api.runehall.com</span>
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">www.runehall.com</span>
                <span className="px-2 py-1 bg-[#222] text-[10px] rounded-sm">cdn.runehall.com</span>
              </div>
            </div>
          </div>

        </div>

        {/* Middle Column: Metrics & Charts */}
        <div className="space-y-6">
          
          {/* Latency Chart */}
          <div className="border border-[#222] bg-[#111] p-4 rounded-sm h-[250px] flex flex-col">
            <h2 className="text-sm font-bold text-[#555] mb-4 flex items-center gap-2">
              <Network size={14} />
              LATENCY (ms)
            </h2>
            <div className="flex-grow">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={latencyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                  <XAxis dataKey="time" hide />
                  <YAxis stroke="#555" fontSize={10} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#111', borderColor: '#333', color: '#FFaa00', fontSize: '12px' }}
                    itemStyle={{ color: '#FFaa00' }}
                  />
                  <Line type="stepAfter" dataKey="latency" stroke="#FFaa00" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Vulnerability Summary */}
          <div className="border border-[#FF0033] bg-[#111] p-4 rounded-sm relative overflow-hidden">
             <div className="absolute top-0 left-0 w-1 h-full bg-[#FF0033]"></div>
             <h2 className="text-sm font-bold text-[#FF0033] mb-2 flex items-center gap-2">
              <AlertTriangle size={14} />
              CRITICAL VULNERABILITIES
            </h2>
            <ul className="text-xs space-y-2 mt-4">
              <li className="flex items-start gap-2">
                <span className="text-[#FF0033] mt-0.5">►</span>
                <span>Exposed Database Ports (3306, 6379, 27017) on public-facing origin IP.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FF0033] mt-0.5">►</span>
                <span>Active development ports (3000, 5000, 8000) in production environment.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FFaa00] mt-0.5">►</span>
                <span>rh420.xyz: Directly accessible admin interfaces (/admin, /api/v1/admin).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FFaa00] mt-0.5">►</span>
                <span>rh420.xyz: Information disclosure via /package.json, /server-status.</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Right Column: Terminal & Users */}
        <div className="space-y-6 flex flex-col h-full">
          
          {/* Terminal */}
          <div className="border border-[#222] bg-[#0a0a0a] p-4 rounded-sm flex-grow flex flex-col min-h-[300px]">
            <h2 className="text-sm font-bold text-[#555] mb-4 flex items-center gap-2 border-b border-[#222] pb-2">
              <Terminal size={14} />
              LIVE OSINT FEED
            </h2>
            <div className="flex-grow overflow-y-auto terminal-scroll font-mono text-[11px] space-y-1">
              {logs.map((log, i) => (
                <div key={i} className={`${
                  log.includes('FAILED') || log.includes('CRITICAL') || log.includes('OFFLINE') ? 'text-[#FF0033]' :
                  log.includes('EXPOSED') || log.includes('WARNING') || log.includes('TIMEOUT') ? 'text-[#FFaa00]' :
                  log.includes('CHAT INTERCEPT') ? 'text-[#00FFFF]' :
                  'text-[#008800]'
                }`}>
                  {log}
                </div>
              ))}
              <div className="animate-pulse text-[#00FF00]">_</div>
            </div>
          </div>

          {/* User Dossiers Summary */}
          <div className="border border-[#222] bg-[#111] p-4 rounded-sm">
            <h2 className="text-sm font-bold text-[#555] mb-4 flex items-center gap-2">
              <Eye size={14} />
              USER DOSSIERS EXTRACTED
            </h2>
            <div className="flex items-end justify-between mb-4">
              <div className="text-4xl font-bold text-white">{liveDossiers.length}</div>
              <div className="text-xs text-[#555]">TOTAL RECORDS</div>
            </div>

            <button 
              onClick={runOsintScan}
              disabled={isScanning}
              className={`w-full mb-4 py-2 text-xs font-bold border transition-colors flex items-center justify-center gap-2 ${
                isScanning ? 'bg-[#222] border-[#555] text-[#555] cursor-not-allowed' : 'bg-[#111] border-[#00FF00] text-[#00FF00] hover:bg-[#00FF00] hover:text-black'
              }`}
            >
              {isScanning ? (
                <>
                  <Activity size={14} className="animate-spin" />
                  SCANNING... {scanProgress > 100 ? 100 : scanProgress}%
                </>
              ) : (
                <>
                  <Crosshair size={14} />
                  RUN G577 OSINT ENGINE
                </>
              )}
            </button>
            
            <div className="space-y-3">
              {liveDossiers.map((dossier, idx) => (
                <div 
                  key={idx} 
                  className="p-2 bg-[#1a1a1a] border border-[#333] rounded-sm cursor-pointer hover:border-[#00FF00] transition-colors"
                  onClick={() => setSelectedUser(dossier)}
                >
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold text-[#00FF00]">{dossier.identifier}</span>
                    <span className="text-[#555]">CONFIDENCE: {dossier.confidence_score}</span>
                  </div>
                  <div className="text-[10px] text-[#888]">SOURCE: {dossier.sources[0]}</div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* User Dossier Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-[#00FF00] w-full max-w-2xl relative shadow-[0_0_30px_rgba(0,255,0,0.15)]">
            <div className="absolute top-0 left-0 w-full h-1 bg-[#00FF00]"></div>
            
            <div className="p-4 border-b border-[#222] flex justify-between items-center bg-[#111]">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Eye size={18} />
                DOSSIER: {selectedUser.identifier}
              </h2>
              <button 
                onClick={() => setSelectedUser(null)}
                className="text-[#555] hover:text-[#FF0033] transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-6 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[#555] text-xs mb-1">IDENTIFIER</div>
                  <div className="font-bold text-white">{selectedUser.identifier}</div>
                </div>
                <div>
                  <div className="text-[#555] text-xs mb-1">CONFIDENCE SCORE</div>
                  <div className={`font-bold ${selectedUser.confidence_score > 0.7 ? 'text-[#00FF00]' : 'text-[#FFaa00]'}`}>
                    {selectedUser.confidence_score.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[#555] text-xs mb-1">KNOWN EMAILS</div>
                  {selectedUser.emails.length > 0 ? (
                    <ul className="list-disc list-inside text-[#008800]">
                      {selectedUser.emails.map((email, i) => <li key={i}>{email}</li>)}
                    </ul>
                  ) : (
                    <div className="text-[#333] italic">NO DATA</div>
                  )}
                </div>
                <div>
                  <div className="text-[#555] text-xs mb-1">KNOWN USERNAMES</div>
                  {selectedUser.usernames.length > 0 ? (
                    <ul className="list-disc list-inside text-[#008800]">
                      {selectedUser.usernames.map((un, i) => <li key={i}>{un}</li>)}
                    </ul>
                  ) : (
                    <div className="text-[#333] italic">NO DATA</div>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[#555] text-xs mb-1">SOCIAL PROFILES</div>
                {Object.keys(selectedUser.social_profiles).length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(selectedUser.social_profiles).map(([platform, url], i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-[#008800] uppercase text-xs">[{platform}]</span>
                        <a href={url} target="_blank" rel="noreferrer" className="text-white hover:underline truncate">
                          {url}
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[#333] italic">NO DATA</div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[#555] text-xs mb-1">ORGANIZATIONS</div>
                  {selectedUser.organizations.length > 0 ? (
                    <div className="text-white">{selectedUser.organizations.join(', ')}</div>
                  ) : (
                    <div className="text-[#333] italic">NO DATA</div>
                  )}
                </div>
                <div>
                  <div className="text-[#555] text-xs mb-1">LOCATIONS</div>
                  {selectedUser.locations.length > 0 ? (
                    <div className="text-white">{selectedUser.locations.join(', ')}</div>
                  ) : (
                    <div className="text-[#333] italic">NO DATA</div>
                  )}
                </div>
              </div>

              <div className="border-t border-[#222] pt-4 mt-4">
                <div className="text-[#555] text-xs mb-2">INTELLIGENCE SOURCES</div>
                <div className="flex flex-wrap gap-2">
                  {selectedUser.sources.map((source, i) => (
                    <span key={i} className="px-2 py-1 bg-[#111] border border-[#333] text-xs rounded-sm text-[#008800]">
                      {source}
                    </span>
                  ))}
                </div>
              </div>
              
              <div className="text-right text-[10px] text-[#555] mt-4">
                LAST UPDATED: {selectedUser.last_updated}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
