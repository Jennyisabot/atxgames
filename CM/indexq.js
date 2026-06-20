require('dotenv').config();const{Telegraf,Markup}=require('telegraf');const fs=require('fs');const dbFile='database.json';let db={users:[]};
function loadDB(){try{if(fs.existsSync(dbFile)){db=JSON.parse(fs.readFileSync(dbFile,'utf8'));}else{saveDB();}}catch(e){console.error("DB load error, resetting:",e);saveDB();}}
function saveDB(){try{fs.writeFileSync(dbFile,JSON.stringify(db,null,2),'utf8');}catch(e){console.error("DB save error:",e);}}
const bot=new Telegraf(process.env.BOT_TOKEN),ADMIN_ID=parseInt(process.env.ADMIN_ID,10),wS={},aS={};
// Helper: Deletes a message automatically after a specified delay (in milliseconds)
function autoDeleteMessage(chatId, messageId, delay = 300000) {
  setTimeout(async () => {
    try {
      await bot.telegram.deleteMessage(chatId, messageId);
      console.log(`🧹 Auto-deleted message ${messageId} after 2 seconds.`);
    } catch (e) {
      console.error(`Could not auto-delete message ${messageId}:`, e.message);
    }
  }, delay);
}
const PKGS={vip1:{name:'VIP 1',cost:5000,roi:0.08},vip2:{name:'VIP 2',cost:10000,roi:0.10},vip3:{name:'VIP 3',cost:30000,roi:0.12},vip4:{name:'VIP 4',cost:70000,roi:0.15},vip5:{name:'VIP 5',cost:150000,roi:0.20},vip6:{name:'VIP 6',cost:400000,roi:0.25},vip7:{name:'VIP 7',cost:1000000,roi:0.30},vip8:{name:'VIP 8',cost:2500000,roi:0.40}};
const uK=()=>Markup.keyboard([['📦 View Packages','💳 Deposit Cash'],['📊 My Account','👥 Referral Program'],['📤 Withdraw Funds','💬 Customer Support']]).resize();
const aK=()=>Markup.keyboard([['🛠️ Edit User Info','💰 Pay Daily ROI'],['👥 View Users','📦 View Packages'],['💳 Deposit Cash','📊 My Account'],['👥 Referral Program','📤 Withdraw Funds'],['💬 Customer Support','❌ Close Admin Menu']]).resize();
bot.start(async(ctx)=>{
  const uid=ctx.from.id,args=ctx.message.text.split(' '),ref=args[1]?parseInt(args[1],10):null;
  
  // FIXED CHECK: Check if the text after the space is exactly 'clearhistory'
  if (args[1] === 'clearhistory') {
    const currentMsgId = ctx.message.message_id;
    const k = uid === ADMIN_ID ? aK() : uK();
    
    // Send deep purge process notice
    const statusMsg = await ctx.reply('🧹 *Purging chat history via link click...*', { parse_mode: 'Markdown' });
    
    // Loops backward up to 1000 items to clean the interface window
    for (let i = 0; i <= 1000; i++) {
      const targetId = currentMsgId - i;
      if (targetId === statusMsg.message_id) continue; 
      ctx.deleteMessage(targetId).catch(() => {});
    }
    
    // Finalize workspace and slide open the primary menu options
    setTimeout(async () => {
      try {
        await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, '✨ *Chat History Cleaned!* \nYour navigation menus have been reloaded below.', {
          parse_mode: 'Markdown',
          ...k
        });
      } catch (e) {}
    }, 1500);
    return; // Break execution here so the welcome note is suppressed
  }

  // Continue with original registration and menu routing system
  delete wS[uid];
  delete aS[uid];
  
  let u = db.users.find(x=>x.id===uid);
  if(!u){
    u={id:uid,username:ctx.from.username||'NoUsername',balance:0,withdrawableBalance:0,totalDeposit:0,earnings:0,totalEarnings:0,activePackages:[],referredBy:(ref&&ref !== uid)?ref:null,hasDeposited:false};
    db.users.push(u);
    saveDB();
  }
  
  return ctx.reply(uid===ADMIN_ID?`👑 *Admin Console*`:`Welcome!`,{parse_mode:'Markdown',...(uid===ADMIN_ID?aK():uK())});
});
bot.hears('🛠️ Edit User Info',async(ctx)=>{if(ctx.from.id===ADMIN_ID){aS[ctx.from.id]={stage:'ID'};return ctx.reply(`🛠️ Enter User ID to edit:`,Markup.removeKeyboard());}});
bot.hears('👥 View Users',async(ctx)=>{if(ctx.from.id===ADMIN_ID)return ctx.reply(`👥 Users: ${db.users.length}\n📈 Active: ${db.users.filter(x=>x.activePackages?.length>0).length}`);});
bot.hears('💰 Pay Daily ROI',async(ctx)=>{if(ctx.from.id!==ADMIN_ID)return;let c=0;for(const u of db.users){if(u.activePackages?.length>0){let p=0,t="";u.activePackages.forEach(k=>{if(PKGS[k]){p+=PKGS[k].cost*PKGS[k].roi;t+=`🔹 ${PKGS[k].name}: +₦${(PKGS[k].cost*PKGS[k].roi).toLocaleString()}\n`;}});if(p>0){u.balance+=p;u.withdrawableBalance+=p;u.earnings+=p;u.totalEarnings+=p;c++;bot.telegram.sendMessage(u.id,`📈 *Daily ROI Alert!*\n\n${t}\n💰 Total: ₦${u.balance.toLocaleString()}`,{parse_mode:'Markdown'}).catch(e=>{});}}}saveDB();return ctx.reply(`✅ Paid ${c} users.`);});
bot.hears('❌ Close Admin Menu',async(ctx)=>{if(ctx.from.id===ADMIN_ID)return ctx.reply('🔄 Loading...',uK());});
bot.hears('📊 My Account',async(ctx)=>{const u=db.users.find(x=>x.id===ctx.from.id);if(!u)return ctx.reply('Type /start');const pkgs=u.activePackages?.length>0?u.activePackages.map(p=>PKGS[p]?.name||p).join(', '):'None';return ctx.reply(`📊 *Account Summary*\n\n📦 ACTIVE PACKAGE: ${pkgs}\n💳 WITHDRAWABLE: ₦${(u.withdrawableBalance||0).toLocaleString()}\n💰 TOTAL BALANCE: ₦${(u.balance||0).toLocaleString()}\n📥 TOTAL DEPOSIT: ₦${(u.totalDeposit||0).toLocaleString()}\n📈 EARNINGS: ₦${(u.earnings||0).toLocaleString()}\n🏆 TOTAL EARNINGS: ₦${(u.totalEarnings||0).toLocaleString()}`, {parse_mode:'Markdown'});});
bot.hears('📤 Withdraw Funds',async(ctx)=>{const uid=ctx.from.id,u=db.users.find(x=>x.id===uid);if(!u)return ctx.reply('Type /start');if((u.withdrawableBalance||0)<1000)return ctx.reply(`❌ Min withdrawal ₦1,000. Balance: ₦${(u.withdrawableBalance||0).toLocaleString()}`);wS[uid]={stage:'BANK'};return ctx.reply(`Step 1/4: Enter **BANK NAME**:`,{parse_mode:'Markdown',...Markup.removeKeyboard()});});
bot.hears('📦 View Packages',async(ctx)=>{let m=`📝 *NOTE: INVESTORS CAN PURCHASE MORE THAN ONE VIP PACKAGE*\n\nAvailable Tiers:\n\n`;Object.keys(PKGS).forEach(k=>{m+=`🔹 ${PKGS[k].name}\n 💰 Cost: ₦${PKGS[k].cost.toLocaleString()}\n 📈 Daily Profit: ₦${(PKGS[k].cost*PKGS[k].roi).toLocaleString()}\n\n`;});return ctx.reply(m,{parse_mode:'Markdown'});});
// STEP 1: Deposit Cash - Multi-step Menu Initiation
// Step 1: Main Menu Button Action
bot.hears('💳 Deposit Cash', async (ctx) => {
  const sentMsg = await ctx.reply('To fund your Account, choose a payment method:', 
    Markup.inlineKeyboard([
      [Markup.button.callback('🏦 Bank Transfer', 'dep_bank')],
      [Markup.button.callback('💳 Debit Card', 'dep_card')],
      [Markup.button.callback('📱 USSD', 'dep_ussd')]
    ])
  );
  // Triggers self-destruct after 2 seconds
  autoDeleteMessage(ctx.from.id, sentMsg.message_id, 300000);
});

// Step 2: Bank Transfer Details Button Action
bot.action('dep_bank', async (ctx) => {
  await ctx.answerCbQuery();
  const uid = ctx.from.id;
  
  const paymentMessage = 
    `Account Name: Prince Okoye\n` +
    `Account Number: \`2535382842\`\n` +
    `Bank Name: Paga\n` +
    `Send Proof of Payment to support @fxcustomercare with ID: \`${uid}\``;

  const sentInfoMsg = await ctx.replyWithMarkdown(paymentMessage);
  // Triggers self-destruct after 2 seconds
  autoDeleteMessage(uid, sentInfoMsg.message_id, 300000);
});
bot.action('dep_card', async (ctx) => {
  await ctx.answerCbQuery();
  return ctx.reply('💳 Debit Card gateway option is currently undergoing maintenance. Please select Bank Transfer.');
});

bot.action('dep_ussd', async (ctx) => {
  await ctx.answerCbQuery();
  return ctx.reply('📱 USSD channel processing is offline. Please use Bank Transfer option.');
});

bot.hears('👥 Referral Program', async (ctx) => { const invites = db.users.filter(x => x.referredBy === ctx.from.id).length; const userBot = ctx.botInfo?.username || 'bot'; return ctx.reply(`👥 *Referral Program*\n\nEarn 10% commission on friend's deposit.\n\nTotal Invites: ${invites}\n🔗 Link: https://t.me/${userBot}?start=${ctx.from.id}`, { parse_mode: 'Markdown' }); });
bot.hears('💬 Customer Support',async(ctx)=>ctx.reply(`For complaints contact Customer Care @fxcustomercare`));
// Admin Broadcast Command: Sends text to EVERY registered investor
bot.command('broadcast', async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return ctx.reply('❌ Unauthorized access.');
  const messageText = ctx.message.text.replace('/broadcast', '').trim();
  if (!messageText) return ctx.reply('Use format: /broadcast [your text here]');
  let successCount = 0;
  for (const user of db.users) {
    try {
      await bot.telegram.sendMessage(user.id, messageText);
      successCount++;
    } catch (error) {
      console.error(`Failed to send broadcast text to ID ${user.id}`);
    }
  }
  return ctx.reply(`📢 Broadcast message text sent to ${successCount} users.`);
});

// Admin DM Command: Sends a text message to ONE specific user by ID
bot.command('msg', async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return ctx.reply('❌ Unauthorized access.');
  const args = ctx.message.text.split(' ');
  const targetId = parseInt(args[1], 10);
  const directMessage = ctx.message.text.split(' ').slice(2).join(' ').trim();
  if (isNaN(targetId) || !directMessage) {
    return ctx.reply('Use format: /msg [User_ID] [Your text message]');
  }
  try {
    await bot.telegram.sendMessage(targetId, `💬 *Message from Admin:* \n\n${directMessage}`, { parse_mode: 'Markdown' });
    return ctx.reply(`✅ Direct text sent safely to user ID: ${targetId}`);
  } catch (error) {
    return ctx.reply(`❌ Transmission failed: ${error.message}`);
  }
});
// Admin Remote Clear Command: Clears the screen for a specific user ID
bot.command('wipeuser', async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return ctx.reply('❌ Unauthorized access.');

  const args = ctx.message.text.split(' ');
  const targetId = parseInt(args[1], 10);

  if (isNaN(targetId)) {
    return ctx.reply('Use format: /wipeuser [User_ID]');
  }

  // Find user to verify they exist in your database
  const targetUser = db.users.find(x => x.id === targetId);
  if (!targetUser) {
    return ctx.reply('❌ User ID not found in database.');
  }

  // Determine the correct menu layout for the target user
  const targetKeyboard = targetId === ADMIN_ID ? aK() : uK();

  try {
    // 800 blank lines to push old messages completely out of view on their screen
    const clearScreen = ".\n" + "\n".repeat(80) + "🧹*.                       .*";
    
    // Remotely transmit the clear screen payload and pop open their keyboard
    await bot.telegram.sendMessage(targetId, clearScreen, {
      parse_mode: 'Markdown',
      ...targetKeyboard
    });

    return ctx.reply(`✅ Chat screen successfully wiped for user ID: ${targetId}`);
  } catch (error) {
    return ctx.reply(`❌ Transmission failed: ${error.message}`);
  }
});
// Admin Remote Message Deletion
bot.command('delmsg', async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return ctx.reply('❌ Unauthorized access.');

  const args = ctx.message.text.split(' ');
  const targetChatId = parseInt(args[1], 10);
  const targetMessageId = parseInt(args[2], 10);

  if (isNaN(targetChatId) || !targetMessageId) {
    return ctx.reply('Use format: /delmsg [User_ID] [Message_ID]');
  }

  try {
    // Remotely tells Telegram to delete that specific message ID in that user's chat
    await bot.telegram.deleteMessage(targetChatId, targetMessageId);
    return ctx.reply(`✅ Message ID ${targetMessageId} deleted successfully from User ${targetChatId}.`);
  } catch (error) {
    return ctx.reply(`❌ Deletion failed: ${error.message}\n(Note: Bots can only delete messages younger than 48 hours)`);
  }
});
// Complete Message Purge Loop (Optimised to 1000 Messages)
// Live Support System: Forwards user messages to Admin, allows Admin to reply directly
bot.use(async (ctx, next) => {
  // 1. If it's a text message from a regular user, forward it to the Admin
  if (ctx.message && ctx.message.text && ctx.from.id !== ADMIN_ID) {
    try {
      // Forwards the message showing the user's original account handle context
      await ctx.forwardMessage(ADMIN_ID);
    } catch (e) {
      console.error("Failed to forward user message to admin:", e);
    }
    return next(); // Continues normal bot functionality (menus, packages, states)
  }

  // 2. If the Admin is replying to a forwarded message, catch it and send it back to the user
  if (ctx.message && ctx.message.reply_to_message && ctx.from.id === ADMIN_ID) {
    const forwardInfo = ctx.message.reply_to_message.forward_from;
    
    if (forwardInfo) {
      try {
        // Send the admin's text back to the specific user's chat ID
        await bot.telegram.sendMessage(forwardInfo.id, `💬 *Message from Support:*\n\n${ctx.message.text}`, { parse_mode: 'Markdown' });
        return ctx.reply(`✅ Message sent to @${forwardInfo.username || forwardInfo.id}`);
      } catch (err) {
        return ctx.reply(`❌ Could not deliver message: ${err.message}`);
      }
    } else {
      return ctx.reply("❌ Cannot reply. This user has hidden their account forwarding privacy settings. Use `/msg [ID] [text]` instead.");
    }
  }

  return next();
});
bot.command('clear', async (ctx) => {
  const uid = ctx.from.id;
  const currentMsgId = ctx.message.message_id; // Get the ID of this current /clear text
  const k = uid === ADMIN_ID ? aK() : uK();
  // Send a quick temporary status notice
  const statusMsg = await ctx.reply('🧹 *Hello Investor*', { parse_mode: 'Markdown' });
  // Loops backward up to 1000 messages and physically erases them from the user's screen
  for (let i = 0; i <= 1000; i++) {
    const targetId = currentMsgId - i;
    // Don't delete the status message yet
    if (targetId === statusMsg.message_id) continue; 
    ctx.deleteMessage(targetId).catch(() => {
      // Quietly skips if message is already missing or older than 48 hours
    });
  }
  // After purging history, update the status message into a clean interface menu
  setTimeout(async () => {
    try {
      await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, '✨ *Chat History Cleaned!* \nYour navigation menus have been reloaded below.', {
        parse_mode: 'Markdown',
        ...k
      });
    } catch (e) {}
  }, 1500); // Wait 1.5 seconds for the loop tasks to clear out safely
});
bot.on('text',async(ctx)=>{// Paste this as the very first line inside your bot.on('text', async (ctx) => {
console.log(`💬 ID: ${ctx.from.id} | Msg ID: ${ctx.message.message_id} | Text: "${ctx.message.text}"`);
const uid=ctx.from.id,txt=ctx.message.text.trim();if(uid===ADMIN_ID&&aS[uid]){const s=aS[uid];if(s.stage==='ID'){const tid=parseInt(txt,10);if(isNaN(tid)||!db.users.find(x=>x.id===tid))return ctx.reply('Invalid ID:');s.tid=tid;s.stage='FIELD';return ctx.reply(`Select Field:`,Markup.keyboard([['TOTAL BALANCE','WITHDRAWABLE'],['TOTAL DEPOSIT','EARNINGS'],['TOTAL EARNINGS','ACTIVE PLANS'],['❌ Cancel']]).resize());}if(s.stage==='FIELD'){if(txt==='❌ Cancel'){delete aS[uid];return ctx.reply('Cancelled.',aK());}s.field=txt;if(txt==='ACTIVE PLANS'){s.stage='PKGS';return ctx.reply(`Type \`clear\` or \`add vip1\``,Markup.removeKeyboard());}s.stage='VAL';return ctx.reply(`Enter value:`,Markup.removeKeyboard());}if(s.stage==='PKGS'){const tu=db.users.find(x=>x.id===s.tid);if(txt.toLowerCase()==='clear'){tu.activePackages=[];saveDB();delete aS[uid];return ctx.reply('Cleared.',aK());}const p=txt.toLowerCase().split(' ');if(p[0]==='add'&&PKGS[p[1]]){tu.activePackages.push(p[1]);saveDB();delete aS[uid];return ctx.reply('Added.',aK());}return ctx.reply('Invalid:');}if(s.stage==='VAL'){const v=parseFloat(txt);if(isNaN(v)||v<0)return ctx.reply('Invalid value:');const tu=db.users.find(x=>x.id===s.tid);if(s.field==='TOTAL BALANCE')tu.balance=v;if(s.field==='WITHDRAWABLE')tu.withdrawableBalance=v;if(s.field==='TOTAL DEPOSIT')tu.totalDeposit=v;if(s.field==='EARNINGS')tu.earnings=v;if(s.field==='TOTAL EARNINGS')tu.totalEarnings=v;saveDB();delete aS[uid];return ctx.reply('Updated.',aK());}}
if(wS[uid]){const s=wS[uid],tu=db.users.find(x=>x.id===uid),k=uid===ADMIN_ID?aK():uK();if(s.stage==='BANK'){s.bank=txt;s.stage='ACC';return ctx.reply('Step 2/4: Enter ACCOUNT NUMBER:');}if(s.stage==='ACC'){if(isNaN(txt)||txt.length<8)return ctx.reply('Invalid number:');s.acc=txt;s.stage='NAME';return ctx.reply('Step 3/4: Enter ACCOUNT NAME:');}if(s.stage==='NAME'){s.name=txt;s.stage='AMT';return ctx.reply(`Step 4/4: Enter AMOUNT (Max ₦${(tu.withdrawableBalance||0).toLocaleString()}):`);}if(s.stage==='AMT'){const amt=parseFloat(txt);if(isNaN(amt)||amt<1000||amt>tu.withdrawableBalance)return ctx.reply('Invalid amount:');tu.withdrawableBalance-=amt;tu.balance-=amt;saveDB();ctx.reply(`✅ Submitted!`,k);bot.telegram.sendMessage(ADMIN_ID,`🚨 *WITHDRAWAL*\n👤 ID: \`${uid}\`\n🏦 Bank: ${s.bank}\n🆔 Acc: \`${s.acc}\`\n📝 Name: ${s.name}\n💵 Amt: ₦${amt.toLocaleString()}`,{parse_mode:'Markdown'}).catch(e=>{});delete wS[uid];}}} );
bot.command('approve',async(ctx)=>{if(ctx.from.id!==ADMIN_ID)return;const a=ctx.message.text.split(' '),tid=parseInt(a[1],10),amt=parseFloat(a[2]);if(isNaN(tid)||isNaN(amt)||amt<=0)return ctx.reply('Use: /approve [ID] [Amt]');let tu=db.users.find(x=>x.id===tid);if(!tu)return ctx.reply('Not found.');tu.balance+=amt;tu.withdrawableBalance+=amt;tu.totalDeposit+=amt;Object.keys(PKGS).forEach(t=>{if(amt===PKGS[t].cost){tu.activePackages||=[];tu.activePackages.push(t);}});if(!tu.hasDeposited&&tu.referredBy){let r=db.users.find(x=>x.id===tu.referredBy);if(r){r.balance+=amt*0.1;r.withdrawableBalance+=amt*0.1;r.earnings+=amt*0.1;r.totalEarnings+=amt*0.1;bot.telegram.sendMessage(r.id,`🎉 Referral Bonus! +₦${(amt*0.1).toLocaleString()}`).catch(e=>{});}tu.hasDeposited=true;}saveDB();ctx.reply('Success.');bot.telegram.sendMessage(tid,`💳 Approved! Balance: ₦${tu.balance.toLocaleString()}`).catch(e=>{});});
bot.command('paydaily',async(ctx)=>{if(ctx.from.id===ADMIN_ID)ctx.telegram.emit('text',ctx);});
async function startApp(){loadDB();await
// Listens for the "/clear" command to clean the view and reload the keyboard
bot.command('clear', async (ctx) => {
  const uid = ctx.from.id;
  const k = uid === ADMIN_ID ? aK() : uK(); // Selects correct keyboard based on user role
  
  try {
    // Delete the user's "/clear" message so it doesn't clutter the workspace
    await ctx.deleteMessage().catch(() => {});
  } catch (e) {}

  // Generates 80 blank lines to push old history completely out of view
  const clearScreen = ".\n" + "\n".repeat(80) + "🧹 *Chat Screen Cleared!* \nYour account menu has been reloaded below.";

  return ctx.reply(clearScreen, { 
    parse_mode: 'Markdown',
    ...k // Automatically pops up their main menu buttons right away
  });
});
bot.catch((err, ctx) => {
  console.error(`Telegraf encountered an error for ${ctx.updateType}`, err);
  
  // Prevent crash if it is just a blocking issue
  if (err.response && err.response.error_code === 403) {
    console.log('Action forbidden: The bot was blocked by a user.');
    return; 
  }
});
 bot.launch();console.log('Investment Bot running with Admin Controls...');}startApp().catch(e=>console.error(e));
process.once('SIGINT',()=>{bot.stop('SIGINT');});process.once('SIGTERM',()=>{bot.stop('SIGTERM');});
