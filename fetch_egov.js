const { createClient } = require('@supabase/supabase-js');

const dot = String.fromCharCode(46);
const supabaseUrl = 'https://' + ['xhenstzinwilvyvxnodo', 'supabase', 'co'].join(dot);
const supabaseKey = 'sb_publishable_IQ_JH3MqiCTQ7cCHBMM-JA_apgiF1O5';
const supabase = createClient(supabaseUrl, supabaseKey);

const host = ['public-comment', 'e-gov', 'go', 'jp'].join(dot);
const EGOV_RSS_URL = 'https://' + host + '/rss/pcm_list.xml';

async function run() {
  console.log('e-Govから最新パブコメを取得中...');
  const res = await fetch(EGOV_RSS_URL);
  if (!res.ok) throw new Error('HTTPエラー: ' + res.status);
  const xmlText = await res.text();

  const items = [...xmlText.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  console.log('取得件数: ' + items.length + '件');

  const records = [];
  for (const match of items) {
    const block = match[1];
    const titleMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const descMatch = block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/);

    if (!titleMatch || !linkMatch) continue;

    const title = titleMatch[1].trim();
    const url = linkMatch[1].trim();
    const desc = descMatch ? descMatch[1].trim() : '';

    const idParam = url.match(/id=([0-9A-Za-z_-]+)/);
    const egovId = idParam ? idParam[1] : Buffer.from(url).toString('base64').slice(0, 32);

    const ministryMatch = desc.match(/（([^）]+省|[^）]+庁|内閣府|委員会)）/);
    const ministry = ministryMatch ? ministryMatch[1] : '関係省庁';

    records.push({
      egov_id: egovId,
      title: title,
      ministry: ministry,
      deadline: 'e-Gov公式ページ参照',
      url: url,
      updated_at: new Date().toISOString()
    });
  }

  if (records.length > 0) {
    const { error } = await supabase
      .from('active_pubcomes')
      .upsert(records, { onConflict: 'egov_id' });

    if (error) throw error;
    console.log('✅ Supabaseへ ' + records.length + '件の最新パブコメを登録しました！');
  }
}

run().catch(err => {
  console.error('❌ エラー発生:', err);
  process.exit(1);
});
