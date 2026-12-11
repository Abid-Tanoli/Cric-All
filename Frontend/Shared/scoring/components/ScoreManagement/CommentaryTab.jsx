import React from 'react';
import BallByBallFeed from '../BallByBallFeed';

export default React.memo(function CommentaryTab({
    formattedHistory,
    oversHistory,
    handleEditBall,
    setActiveTab,
    useAICommentary = false,
}) {
    return (
        <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-bold font-raj text-link">Ball by Ball Commentary</h3>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-destructive rounded-full animate-pulse" />
                    <span className="text-sm font-bold text-muted-foreground">Live</span>
                </div>
            </div>
            <BallByBallFeed
                history={formattedHistory}
                overs={oversHistory}
                onEdit={handleEditBall}
                onSwitchTab={setActiveTab}
                compact={false}
                basicCommentary={!useAICommentary}
            />
        </div>
    );
});
