import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useSelector } from 'react-redux';
import WagonWheel from '../components/ScoreManagement/WagonWheel';
import PartnershipBuilder from '../components/ScoreManagement/PartnershipBuilder';
import { API_BASE_URL } from '../services/api';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import { Icon } from "@shared/ui/icons";

const TABS = ['Live', 'Scorecard', 'Commentary', 'Stats', 'Overs', 'Playing XI', 'Wagon Wheel', 'Partnerships', 'Photos', 'Videos', 'Blogs'];

export default function LiveMatchView() {
  const { id } = useParams();
  const { token } = useSelector((state) => state.auth);
  
  const [activeTab, setActiveTab] = useState('Live');
  const [matchData, setMatchData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMatch = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/matches/${id}`);
      setMatchData(res.data);
    } catch (err) {
      setError('Failed to load match data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatch();
    const interval = setInterval(fetchMatch, 5000); // Poll every 5s for live updates
    return () => clearInterval(interval);
  }, [id]);

  if (loading && !matchData) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-foreground"><div className="animate-spin rounded-full h-16 w-16 border-t-4 border-success"></div></div>;
  }
  if (error || !matchData) return <div className="min-h-screen bg-background flex items-center justify-center text-destructive">{error || 'Match not found'}</div>;

  const currentInningsIndex = matchData.currentInnings || 0;
  const currentInnings = matchData.innings[currentInningsIndex] || {};
  const isMatchOver = matchData.status === 'completed';

  // Team Details
  const team1 = matchData.teams[0];
  const team2 = matchData.teams[1];
  const inn1 = matchData.innings[0] || {};
  const inn2 = matchData.innings[1];
  
  const currentBattingTeamId = currentInnings.team?._id || currentInnings.team;
  const isTeam1Batting = currentBattingTeamId === team1._id;
  const battingTeam = isTeam1Batting ? team1 : team2;
  const bowlingTeam = isTeam1Batting ? team2 : team1;

  // Active Batsmen & Bowler
  const activeBatsmen = (currentInnings.batting || []).filter(b => !b.isOut && b.player).slice(0, 2);
  const strikerId = currentInnings.onStrikeBatsman?._id || currentInnings.onStrikeBatsman;
  
  const oversHistory = currentInnings.oversHistory || [];
  const currentOverData = oversHistory.length > 0 ? oversHistory[oversHistory.length - 1] : null;
  const activeBowlerId = currentInnings.currentBowler?._id || currentInnings.currentBowler;
  const activeBowlerData = (currentInnings.bowling || []).find(b => (b.player?._id || b.player) === activeBowlerId);

  // Fall of wickets formatting
  const getFOW = (innings) => {
    const sortedBatters = [...(innings.batting || [])].sort((a,b) => a.position - b.position);
    let fallWickets = [];
    let r = 0;
    sortedBatters.forEach(b => {
        if(b.isOut) {
            r++;
            fallWickets.push(`${r}-${b.runs} (${b.player?.name || 'Player'}, ${b.balls}b)`);
        }
    });
    return fallWickets.join(', ');
  };

  const getExtras = (innings) => {
      const e = innings.extras || { wides:0, noBalls:0, byes:0, legByes:0 };
      return `(w: ${e.wides}, nb: ${e.noBalls}, b: ${e.byes}, lb: ${e.legByes})`;
  };

  const calculateCRR = (innings) => {
      return innings.runRate ? innings.runRate.toFixed(2) : ((innings.runs || 0) / (Math.max(1, innings.balls || 1) / 6)).toFixed(2);
  };

  return (
    <>
      <style>{`
        .font-rajdhani { font-family: var(--font-score); }
        .font-inter { font-family: 'Inter', sans-serif; }
        .custom-scrollbar::-webkit-scrollbar { height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #0f172a; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 4px; }
        @keyframes pulse-dot { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.5); opacity: 0.5; } }
        .animate-pulse-dot { animation: pulse-dot 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
      `}</style>

      <div className="min-h-screen bg-background text-foreground font-inter">
        
        {/* TOP NAVBAR */}
        <div className="sticky top-0 z-50 bg-background border-b border-border shadow-md">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <Link to="/admin/live" className="text-2xl font-bold font-rajdhani text-foreground flex items-center gap-2 hover:opacity-80">
                <span className="text-success"><Icon name="bat" /></span> AdminLive
              </Link>
              <div className="hidden md:block text-sm text-muted-foreground font-medium border-l border-border pl-6">
                {team1?.name} vs {team2?.name} · {matchData.series || matchData.matchType} · <span className={!isMatchOver ? "text-destructive font-bold capitalize" : "text-muted-foreground"}>{matchData.status}</span>
              </div>
            </div>
            <div className="flex items-center gap-4 text-muted-foreground">
                <Link to="/admin/score" className="text-sm font-bold bg-link text-link-foreground px-4 py-1.5 rounded-lg hover:bg-link/90 transition shadow">Manage Score</Link>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-4">
            <div className="flex overflow-x-auto custom-scrollbar">
              {TABS.map(tab => (
                <button 
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-3 whitespace-nowrap text-sm font-bold transition flex flex-col relative ${activeTab === tab ? 'text-success' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {tab}
                  {activeTab === tab && <div className="absolute bottom-0 left-0 w-full h-[3px] bg-success rounded-t-md"></div>}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* MATCH HEADER */}
        <div className="bg-card border-b border-border">
          <div className="max-w-7xl mx-auto px-4 py-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              
              <div className="flex-1 w-full text-center md:text-left">
                {!isMatchOver ? (
                  <div className="inline-flex items-center gap-2 bg-background rounded-full px-3 py-1 mb-4 border border-destructive/30">
                    <div className="w-2 h-2 rounded-full bg-destructive animate-pulse-dot"></div>
                    <span className="text-destructive text-sm font-bold">LIVE</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 bg-background rounded-full px-3 py-1 mb-4 border border-input">
                    <span className="text-muted-foreground text-sm font-bold">Completed</span>
                  </div>
                )}
                
                <div className="flex items-center justify-between md:justify-start md:gap-10 mb-2">
                  <div className="flex items-center gap-3">
                    {team1?.logo ? <img src={team1.logo} alt="" className="w-8 h-8 rounded-full" /> : <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center font-bold">{team1?.name?.charAt(0)}</div>}
                    <div>
                      <h2 className="text-xl font-bold font-rajdhani text-foreground">{team1?.name}</h2>
                      <div className="text-muted-foreground text-sm text-left">{inn1?.overs || 0}.{inn1?.balls%6||0} Ov</div>
                    </div>
                  </div>
                  <div className={`text-3xl font-bold font-rajdhani ${isTeam1Batting ? 'text-success' : 'text-foreground'}`}>{inn1?.runs || 0}/{inn1?.wickets || 0}</div>
                </div>
                
                <div className="flex items-center justify-between md:justify-start md:gap-3 mb-2 opacity-60">
                   <div className="text-muted-foreground font-bold text-sm">VS</div>
                </div>

                <div className="flex items-center justify-between md:justify-start md:gap-10">
                  <div className="flex items-center gap-3">
                    {team2?.logo ? <img src={team2.logo} alt="" className="w-8 h-8 rounded-full" /> : <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center font-bold">{team2?.name?.charAt(0)}</div>}
                    <div>
                      <h2 className="text-xl font-bold font-rajdhani text-foreground">{team2?.name}</h2>
                      <div className="text-muted-foreground text-sm text-left">{inn2 ? `${inn2.overs}.${inn2.balls%6} Ov` : 'Yet to bat'}</div>
                    </div>
                  </div>
                  <div className={`text-3xl font-bold font-rajdhani ${!isTeam1Batting ? 'text-success' : 'text-foreground'}`}>{inn2?.runs || 0}/{inn2?.wickets || 0}</div>
                </div>
              </div>

              <div className="w-full md:w-[400px] flex flex-col gap-4">
                <div className="text-success text-center md:text-right text-sm font-bold bg-success/5 py-2 px-4 rounded border border-success/20">
                  {matchData.result?.description || (currentInnings.target ? `${battingTeam?.name} needs ${currentInnings.target - currentInnings.runs} runs` : `${battingTeam?.name} elected to bat first`)}
                </div>
                
                <div className="bg-background p-4 rounded-xl border border-border">
                  <div className="flex justify-between text-sm font-bold mb-2 capitalize">
                    <span className="text-muted-foreground">Win Probability</span>
                  </div>
                  <div className="text-center text-sm text-muted-foreground">Stat not available during live play</div>
                </div>
                
                <div className="text-right text-sm text-muted-foreground">
                  {matchData.venue} • {new Date(matchData.startAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        <div className="max-w-7xl mx-auto px-4 py-8">
          
          {activeTab === 'Live' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                
                <div className="bg-card rounded-xl border border-border p-6 shadow-lg">
                  <h3 className="text-muted-foreground text-sm font-bold capitalize mb-4">Batting - {battingTeam?.name}</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="text-muted-foreground text-sm border-b border-border">
                        <tr>
                          <th className="pb-2 font-normal">Batsman</th>
                          <th className="pb-2 font-normal text-right">R</th>
                          <th className="pb-2 font-normal text-right">B</th>
                          <th className="pb-2 font-normal text-right">4s</th>
                          <th className="pb-2 font-normal text-right">6s</th>
                          <th className="pb-2 font-normal text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {activeBatsmen.length === 0 && <tr><td colSpan="6" className="py-4 text-center text-sm text-muted-foreground">No batsmen selected yet</td></tr>}
                        {activeBatsmen.map(b => (
                          <tr key={b.player._id}>
                            <td className={`py-3 font-bold text-foreground ${strikerId === b.player._id ? 'border-l-2 border-success pl-3' : 'pl-4'}`}>
                              {b.player.name} {strikerId === b.player._id ? '*' : ''}
                            </td>
                            <td className="py-3 text-right font-bold text-foreground">{b.runs}</td>
                            <td className="py-3 text-right text-muted-foreground">{b.balls}</td>
                            <td className="py-3 text-right text-muted-foreground">{b.fours}</td>
                            <td className="py-3 text-right text-muted-foreground">{b.sixes}</td>
                            <td className="py-3 text-right text-muted-foreground">{b.strikeRate.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-8 overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="text-muted-foreground text-sm border-b border-border">
                        <tr>
                          <th className="pb-2 font-normal">Bowler</th>
                          <th className="pb-2 font-normal text-right">O</th>
                          <th className="pb-2 font-normal text-right">M</th>
                          <th className="pb-2 font-normal text-right">R</th>
                          <th className="pb-2 font-normal text-right pr-2">W</th>
                          <th className="pb-2 font-normal text-right">Econ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!activeBowlerData ? <tr><td colSpan="6" className="py-4 text-center text-sm text-muted-foreground">No bowler selected</td></tr> : (
                          <tr>
                            <td className="py-3 font-bold text-foreground pl-4">{activeBowlerData.player?.name}</td>
                            <td className="py-3 text-right text-muted-foreground">{activeBowlerData.overs}.{activeBowlerData.balls % 6}</td>
                            <td className="py-3 text-right text-muted-foreground">{activeBowlerData.maidens}</td>
                            <td className="py-3 text-right text-muted-foreground">{activeBowlerData.runs}</td>
                            <td className="py-3 text-right font-bold text-destructive pr-2">{activeBowlerData.wickets}</td>
                            <td className="py-3 text-right text-muted-foreground">{activeBowlerData.economy.toFixed(2)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-6 pt-6 border-t border-border">
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-muted-foreground font-bold">Recent Balls</span>
                      <div className="flex gap-2 font-rajdhani font-bold flex-wrap">
                        {(!currentOverData || currentOverData.balls.length === 0) && <span className="text-sm text-muted-foreground font-inter font-normal">No balls bowled in this over</span>}
                        {(currentOverData?.balls || []).map((ball, idx) => (
                           <span key={ball._id || `${currentOverData.overNumber}-${idx}`} className={`w-7 h-7 flex items-center justify-center rounded-full text-sm shadow-sm ${ball.isWicket ? 'bg-ball-wicket text-ball-wicket-foreground' : ball.runs === 6 ? 'bg-ball-six text-ball-six-foreground' : ball.runs === 4 ? 'bg-ball-four text-ball-four-foreground' : ball.isWide||ball.isNoBall ? 'bg-ball-extra text-ball-extra-foreground' : 'bg-card text-foreground border border-border'}`}>
                             {ball.isWicket ? 'W' : ball.isWide ? `${ball.runs}wd` : ball.isNoBall ? `${ball.runs}nb` : ball.runs}
                           </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-1 space-y-6">
                <div className="bg-card rounded-xl border border-border p-5 shadow-lg">
                  <h3 className="text-sm font-bold text-muted-foreground mb-4">Innings Stats</h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-background p-3 rounded">
                      <span className="text-sm text-muted-foreground">Current RR</span>
                      <span className="font-rajdhani font-bold text-xl text-foreground">{calculateCRR(currentInnings)}</span>
                    </div>
                    {currentInnings.target && (
                      <div className="flex justify-between items-center bg-background p-3 rounded border border-success/30">
                        <span className="text-sm text-muted-foreground">Required RR</span>
                        <span className="font-rajdhani font-bold text-xl text-success">
                          {((currentInnings.target - currentInnings.runs) / (Math.max(1, (matchData.totalOvers * 6) - (currentInnings.balls||0)) / 6)).toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center bg-background p-3 rounded">
                      <span className="text-sm text-muted-foreground">Extras</span>
                      <span className="font-rajdhani font-bold text-lg text-foreground">{(currentInnings.extras?.wides||0) + (currentInnings.extras?.noBalls||0) + (currentInnings.extras?.byes||0) + (currentInnings.extras?.legByes||0)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Scorecard' && (
            <div className="space-y-8">
              {matchData.innings.map((inn, innIdx) => {
                if (!inn.team) return null;
                const isCurrent = innIdx === currentInningsIndex;
                const tm = matchData.teams.find(t => t._id === (inn.team._id || inn.team)) || inn.team;
                
                return (
                  <div key={innIdx} className={`bg-card rounded-xl border border-border shadow-lg overflow-hidden ${isCurrent && !isMatchOver ? 'ring-2 ring-success/50 relative' : ''}`}>
                    <div className="bg-background px-6 py-4 flex justify-between items-center border-b border-border">
                      <h3 className="font-bold text-lg text-foreground">{tm?.name} Innings {isCurrent && !isMatchOver && <span className="ml-2 px-2 py-0.5 rounded text-sm font-bold bg-destructive text-destructive-foreground">Live</span>}</h3>
                      <span className={`font-rajdhani font-bold text-xl ${isCurrent && !isMatchOver ? 'text-success' : 'text-foreground'}`}>{inn.runs}/{inn.wickets} <span className="text-sm text-muted-foreground font-inter font-normal">({inn.overs}.{inn.balls%6} Ov)</span></span>
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left whitespace-nowrap">
                        <thead className="bg-card text-muted-foreground text-sm capitalize border-b border-border">
                          <tr>
                            <th className="px-6 py-3 font-semibold">Batsman</th>
                            <th className="px-6 py-3 font-semibold">Dismissal</th>
                            <th className="px-4 py-3 font-semibold text-right">R</th>
                            <th className="px-4 py-3 font-semibold text-right">B</th>
                            <th className="px-4 py-3 font-semibold text-right">4s</th>
                            <th className="px-4 py-3 font-semibold text-right">6s</th>
                            <th className="px-4 py-3 font-semibold text-right">SR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-sm">
                          {inn.batting.map(b => (
                            <tr key={b.player?._id} className="hover:bg-background/50 transition">
                              <td className="px-6 py-4 font-bold text-foreground">{b.player?.name}</td>
                              <td className={`px-6 py-4 ${b.isOut ? 'text-muted-foreground' : 'font-medium text-success'}`}>
                                {b.isOut ? (b.dismissalType ? `${b.dismissalType}` : 'out') : 'not out'}
                              </td>
                              <td className="px-4 py-4 text-right font-bold text-foreground">{b.runs}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.balls}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.fours}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.sixes}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.strikeRate.toFixed(2)}</td>
                            </tr>
                          ))}
                          <tr className="bg-background">
                            <td className="px-6 py-4 font-bold text-foreground">Extras</td>
                            <td className="px-6 py-4 text-muted-foreground">{getExtras(inn)}</td>
                            <td className="px-4 py-4 text-right font-bold text-foreground">
                              {(inn.extras?.wides||0) + (inn.extras?.noBalls||0) + (inn.extras?.byes||0) + (inn.extras?.legByes||0)}
                            </td>
                            <td colSpan="4"></td>
                          </tr>
                          <tr className="bg-card border-t-2 border-border">
                            <td className="px-6 py-4 font-bold text-foreground text-lg">Total</td>
                            <td className="px-6 py-4 text-muted-foreground">{inn.overs}.{inn.balls%6} Ov (RR: {calculateCRR(inn)})</td>
                            <td className={`px-4 py-4 text-right font-bold ${isCurrent && !isMatchOver ? 'text-success' : 'text-foreground'} text-lg`}>{inn.runs}/{inn.wickets}</td>
                            <td colSpan="4"></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="p-6 bg-background border-y border-border">
                      <h4 className="text-sm font-bold text-muted-foreground mb-2">Fall of wickets</h4>
                      <p className="text-sm leading-relaxed text-foreground">{getFOW(inn) || 'None yet'}</p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left whitespace-nowrap">
                        <thead className="bg-card text-muted-foreground text-sm capitalize border-b border-border">
                          <tr>
                            <th className="px-6 py-3 font-semibold">Bowler</th>
                            <th className="px-4 py-3 font-semibold text-right">O</th>
                            <th className="px-4 py-3 font-semibold text-right">M</th>
                            <th className="px-4 py-3 font-semibold text-right">R</th>
                            <th className="px-4 py-3 font-semibold text-right text-destructive">W</th>
                            <th className="px-4 py-3 font-semibold text-right">Econ</th>
                            <th className="px-4 py-3 font-semibold text-right">WD</th>
                            <th className="px-4 py-3 font-semibold text-right">NB</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-sm">
                          {inn.bowling.map(b => (
                            <tr key={b.player?._id} className="hover:bg-background/50 transition">
                              <td className="px-6 py-4 font-bold text-foreground">{b.player?.name}</td>
                              <td className="px-4 py-4 text-right">{b.overs}.{b.balls%6}</td>
                              <td className="px-4 py-4 text-right">{b.maidens}</td>
                              <td className="px-4 py-4 text-right">{b.runs}</td>
                              <td className="px-4 py-4 text-right font-bold text-destructive">{b.wickets}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.economy.toFixed(2)}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.wides}</td>
                              <td className="px-4 py-4 text-right text-muted-foreground">{b.noBalls}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'Overs' && (
             <div className="bg-card rounded-xl border border-border shadow-lg overflow-hidden">
                <div className="bg-background px-6 py-4 flex justify-between items-center border-b border-border">
                  <h3 className="font-bold text-lg text-foreground">Over-by-over Analysis</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left whitespace-nowrap">
                        <thead className="bg-card text-muted-foreground text-sm capitalize border-b border-border">
                          <tr>
                              <th className="px-6 py-4 font-semibold w-16 text-center">Over</th>
                              <th className="px-4 py-4 font-semibold">Bowler</th>
                              <th className="px-6 py-4 font-semibold">Ball by ball</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-sm font-rajdhani">
                          {[...oversHistory].reverse().map((o, idx) => {
                             const bowlerName = (currentInnings.bowling || []).find(b => (b.player?._id || b.player) === o.bowler)?.player?.name || 'Unknown';
                             const overKey = o._id || o.overNumber || idx;
                             return (
                               <tr key={overKey} className="hover:bg-background/50 transition">
                                 <td className="px-6 py-5 text-center font-bold text-lg text-foreground">{o.overNumber}</td>
                                 <td className="px-4 py-5 text-foreground font-inter font-bold">{bowlerName}</td>
                                 <td className="px-6 py-5">
                                    <div className="flex gap-2">
                                        {(o.balls || []).map((ball, bIdx) => (
                                          <span key={ball._id || `${overKey}-${bIdx}`} className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-bold font-inter shadow-sm ${ball.isWicket ? 'bg-ball-wicket text-ball-wicket-foreground' : ball.runs === 6 ? 'bg-ball-six text-ball-six-foreground' : ball.runs === 4 ? 'bg-ball-four text-ball-four-foreground' : ball.isWide||ball.isNoBall ? 'bg-ball-extra text-ball-extra-foreground' : 'bg-card text-foreground border border-border'}`}>
                                            {ball.isWicket ? 'W' : ball.isWide ? `${ball.runs}wd` : ball.isNoBall ? `${ball.runs}nb` : ball.runs}
                                          </span>
                                        ))}
                                    </div>
                                 </td>
                               </tr>
                             )
                          })}
                        </tbody>
                    </table>
                </div>
             </div>
          )}

          {activeTab === 'Playing XI' && (() => {
            const getSquadForTeam = (teamId) => {
              const squad = (matchData.squad15 || []).find(s => (s.team?._id || s.team) === teamId);
              if (squad?.players?.length > 0) return { players: squad.players, meta: squad };
              const pxi = (matchData.playingXI || []).find(p => (p.team?._id || p.team) === teamId);
              return { players: pxi?.players || [], meta: null };
            };
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {matchData.teams.map((team, idx) => {
                  const { players, meta } = getSquadForTeam(team._id);
                  const capId = meta?.captain?._id || meta?.captain;
                  const vcId = meta?.viceCaptain?._id || meta?.viceCaptain;
                  const wkIds = (meta?.wicketKeepers || []).map(w => w?._id || w);
                  return (
                    <div key={team._id} className="bg-card rounded-xl border border-border shadow-lg overflow-hidden">
                      <div className="bg-background px-6 py-4 flex items-center justify-between border-b border-border">
                        <h3 className="font-bold text-lg text-foreground">{team.name} Squad</h3>
                        <span className="text-sm text-muted-foreground font-bold">{players.length} players</span>
                      </div>
                      {players.length === 0 ? (
                        <div className="p-10 text-center text-sm text-muted-foreground">No squad selected yet</div>
                      ) : (
                        <div className="divide-y divide-border/50 px-2 lg:px-6 py-2">
                          {players.map((p, i) => {
                            const pid = p._id || p;
                            const isCap = capId === pid;
                            const isVC = vcId === pid;
                            const isWK = wkIds.includes(pid);
                            return (
                              <div key={pid} className="flex items-center justify-between py-3 hover:bg-background/30 px-4 rounded transition">
                                <div className="flex items-center gap-3">
                                  <span className="w-6 h-6 rounded-full bg-border flex items-center justify-center text-sm font-bold text-foreground">{i+1}</span>
                                  <div>
                                    <div className="font-bold text-foreground text-[15px]">{p.name || 'Player'}</div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                                      <span>{p.playingRole || ''}</span>
                                      <BattingPositionBadge value={p.battingPosition} />
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  {isCap && <span className="px-2 py-0.5 bg-warning/10 text-warning rounded text-sm font-bold border border-warning/20">C</span>}
                                  {isVC && <span className="px-2 py-0.5 bg-link/10 text-link rounded text-sm font-bold border border-link/20">VC</span>}
                                  {isWK && <span className="px-2 py-0.5 bg-link/10 text-link rounded text-sm font-bold border border-link/20">WK</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {activeTab === 'Wagon Wheel' && (
            <WagonWheel battingData={currentInnings.batting} innings={currentInnings} />
          )}

          {activeTab === 'Partnerships' && (
            <PartnershipBuilder batting={currentInnings.batting} ballByBall={currentInnings.ballByBall || currentInnings.balls || []} />
          )}

          {activeTab === 'Stats' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-card rounded-xl border border-border p-6">
                <h3 className="text-muted-foreground text-sm font-bold capitalize mb-4">Batting Stats - {battingTeam?.name}</h3>
                <div className="space-y-4">
                  {currentInnings.batting?.map(b => (
                    <div key={b.player?._id} className="flex justify-between items-center bg-background p-3 rounded">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-foreground">{b.player?.name}</span>
                        {b.isOut && <span className="text-sm text-destructive">({b.dismissalType})</span>}
                      </div>
                      <div className="text-right">
                        <span className="font-rajdhani font-bold text-lg text-foreground">{b.runs}</span>
                        <span className="text-sm text-muted-foreground"> ({b.balls}b)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="bg-card rounded-xl border border-border p-6">
                <h3 className="text-muted-foreground text-sm font-bold capitalize mb-4">Bowling Stats - {bowlingTeam?.name}</h3>
                <div className="space-y-4">
                  {currentInnings.bowling?.map(b => (
                    <div key={b.player?._id} className="flex justify-between items-center bg-background p-3 rounded">
                      <span className="font-bold text-foreground">{b.player?.name}</span>
                      <div className="text-right">
                        <span className="font-rajdhani font-bold text-lg text-foreground">{b.wickets}/{b.runs}</span>
                        <span className="text-sm text-muted-foreground"> (ER: {b.economy})</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Placeholders for unused tabs designed by prompt */}
          {['Table', 'Photos', 'Videos', 'Blogs', 'Commentary'].includes(activeTab) && (
            <div className="bg-card p-20 text-center rounded-xl border border-border shadow border-dashed">
              <h2 className="text-2xl font-bold font-rajdhani text-foreground mb-2">{activeTab}</h2>
              <p className="text-muted-foreground">Live dynamic matching for this tab is under construction.</p>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
