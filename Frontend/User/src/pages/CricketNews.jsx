import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Icon } from "@shared/ui/icons";

// The news list, or null when it could not be loaded (the page keeps what it shows).
async function getNews() {
  try {
    const res = await api.get('/international/news?limit=50');
    return res.data.data || [];
  } catch (e) {
    console.error('News fetch error:', e);
    return null;
  }
}

export default function CricketNews() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');

  // First load: `loading` already starts true, so it is only switched off.
  useEffect(() => {
    getNews().then((list) => {
      if (list) setArticles(list);
      setLoading(false);
    });
  }, []);

  const fetchNews = async () => {
    setLoading(true);
    const list = await getNews();
    if (list) setArticles(list);
    setLoading(false);
  };

  const getFilteredArticles = () => {
    if (activeFilter === 'all') return articles;
    return articles.filter(a => a.source.toLowerCase().includes(activeFilter.toLowerCase()));
  };

  const sources = ['all', ...new Set(articles.map(a => a.source))];

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-link dark:text-white">Cricket News</h1>
            <p className="text-sm text-muted-foreground mt-1">Latest cricket updates curated for CricAll.</p>
          </div>
          <button
            onClick={fetchNews}
            className="bg-link hover:bg-foreground text-link-foreground text-sm font-bold capitalize px-5 py-2.5 rounded-xl transition-all"
          >
            Refresh
          </button>
        </div>

        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {sources.map(source => (
            <button
              key={source}
              onClick={() => setActiveFilter(source)}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold capitalize whitespace-nowrap transition-all ${
                activeFilter === source
                  ? 'bg-link text-link-foreground'
                  : 'bg-card text-muted-foreground hover:text-link border border-border'
              }`}
            >
              {source === 'all' ? 'All' : source}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block w-8 h-8 border-4 border-link border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground mt-4 text-sm font-bold">Loading news...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {getFilteredArticles().length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <p className="text-4xl mb-4"><Icon name="news" /></p>
                <p className="text-lg font-bold">No news articles available</p>
              </div>
            ) : (
              getFilteredArticles().map((article, i) => (
                <a
                  key={i}
                  href={article.link}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-card hover:bg-accent rounded-xl border border-border overflow-hidden transition-all group"
                >
                  <div className="flex gap-5 p-6">
                    {article.image && (
                      <img
                        src={article.image}
                        alt=""
                        className="w-32 h-32 rounded-xl object-cover flex-shrink-0"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-bold capitalize text-link bg-link/10 px-3 py-1 rounded-full">
                          {article.source}
                        </span>
                        {article.pubDate && (
                          <span className="text-sm text-muted-foreground">
                            {new Date(article.pubDate).toLocaleDateString()} - {new Date(article.pubDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-link group-hover:text-link transition-colors line-clamp-2">
                        {article.title}
                      </h3>
                      {article.description && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{article.description}</p>
                      )}
                      <span className="text-sm font-bold text-link mt-3 inline-block group-hover:underline">Read full story</span>
                    </div>
                  </div>
                </a>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
