/**
 * Market Now (EOD) Script
 * 画像とzipは既存PNG/ZIPを参照しているだけ
 */

document.addEventListener('DOMContentLoaded', function() {
    initializeDownloadTracking();
    initializeExternalLinks();
    initializeFAQ();
});

/**
 * ダウンロードボタンの追跡機能
 */
function initializeDownloadTracking() {
    const downloadBtn = document.getElementById('downloadBtn');
    
    if (downloadBtn) {
        downloadBtn.addEventListener('click', function(event) {
            console.info('Market Now (EOD) ZIP downloaded:', {
                timestamp: new Date().toISOString(),
                filename: 'Market-Now.zip',
                userAgent: navigator.userAgent
            });
        });
    }
}

/**
 * 外部リンクの自動設定（保険）
 */
function initializeExternalLinks() {
    const externalLinks = document.querySelectorAll('a[href^="http"], a[href^="https://"]');
    
    externalLinks.forEach(link => {
        // 同ドメインでない場合のみ処理
        if (!link.href.startsWith(window.location.origin)) {
            if (!link.hasAttribute('target')) {
                link.setAttribute('target', '_blank');
            }
            if (!link.hasAttribute('rel')) {
                link.setAttribute('rel', 'noopener noreferrer');
            }
        }
    });
}

/**
 * FAQ機能の初期化
 */
function initializeFAQ() {
    const expandAllBtn = document.getElementById('expandAll');
    const collapseAllBtn = document.getElementById('collapseAll');
    const faqItems = document.querySelectorAll('.faq-item');
    
    if (expandAllBtn && collapseAllBtn && faqItems.length > 0) {
        // すべて展開
        expandAllBtn.addEventListener('click', function() {
            faqItems.forEach(item => {
                item.open = true;
            });
            console.info('FAQ: All items expanded');
        });
        
        // すべて閉じる
        collapseAllBtn.addEventListener('click', function() {
            faqItems.forEach(item => {
                item.open = false;
            });
            console.info('FAQ: All items collapsed');
        });
        
        // 個別のFAQアイテムのクリックログ
        faqItems.forEach((item, index) => {
            const summary = item.querySelector('summary');
            if (summary) {
                summary.addEventListener('click', function() {
                    // 次のフレームでopen状態をチェック
                    setTimeout(() => {
                        const action = item.open ? 'opened' : 'closed';
                        console.info(`FAQ item ${index + 1} ${action}:`, summary.textContent.trim());
                    }, 0);
                });
            }
        });
    }
}

/**
 * キーボードナビゲーション向上（アクセシビリティ）
 */
document.addEventListener('keydown', function(event) {
    // Enterキーでダウンロードボタンを押下可能に
    if (event.key === 'Enter' && event.target.id === 'downloadBtn') {
        event.target.click();
    }
    
    // スペースキーでFAQコントロールボタンを押下可能に
    if (event.key === ' ' && (event.target.id === 'expandAll' || event.target.id === 'collapseAll')) {
        event.preventDefault();
        event.target.click();
    }
});

/**
 * スムーススクロール機能（将来的なアンカーリンク対応）
 */
function smoothScrollToElement(targetId) {
    const target = document.getElementById(targetId);
    if (target) {
        target.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }
}

/**
 * パフォーマンス計測（開発時の参考用）
 */
window.addEventListener('load', function() {
    if (performance && performance.timing) {
        const loadTime = performance.timing.loadEventEnd - performance.timing.navigationStart;
        console.info('Page load time:', loadTime + 'ms');
    }
});