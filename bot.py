
import discord
from discord import app_commands
from discord.ui import Modal, TextInput
import os
from dotenv import load_dotenv
from database import db
from utils import is_valid_name, calculate_tickets, get_total_tickets, format_tickets_list, abbreviate_name
from threading import Thread
from flask import Flask
import logging

# Configurar logging para produção
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)

load_dotenv()

# Servidor HTTP para manter o bot online
app = Flask(__name__)

@app.route('/')
def home():
    return "✅ Bot Discord está online e rodando!", 200

@app.route('/health')
def health():
    return {"status": "healthy", "bot": client.user.name if client.user else "connecting"}, 200

def run_http():
    port = int(os.getenv('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)

intents = discord.Intents.default()
intents.message_content = True
intents.members = True
intents.guilds = True

client = discord.Client(intents=intents)
tree = app_commands.CommandTree(client)

class InscricaoModal(Modal, title='Inscrição no Sorteio'):
    nome = TextInput(
        label='Primeiro Nome',
        placeholder='Digite seu primeiro nome',
        required=True,
        max_length=50,
        min_length=3
    )
    
    sobrenome = TextInput(
        label='Sobrenome',
        placeholder='Digite seu sobrenome',
        required=True,
        max_length=50,
        min_length=3
    )
    
    hashtag = TextInput(
        label='Hashtag do Sorteio',
        placeholder='Ex: #Sorteio2025',
        required=True,
        max_length=100
    )
    
    async def on_submit(self, interaction: discord.Interaction):
        nome = self.nome.value.strip()
        sobrenome = self.sobrenome.value.strip()
        hashtag = self.hashtag.value.strip()
        user_id = str(interaction.user.id)
        
        # Validação de blacklist
        if db.is_blacklisted(user_id):
            blacklist_info = next((u for u in db.get_blacklist() if u['user_id'] == user_id), None)
            motivo = blacklist_info['reason'] if blacklist_info else 'Sem motivo especificado'
            await interaction.response.send_message(
                f'🚫 **Você está banido e não pode participar.**\n**Motivo:** {motivo}',
                ephemeral=True
            )
            return
        
        # Validação de já inscrito
        if db.is_registered(user_id):
            await interaction.response.send_message(
                '❌ **Você já está inscrito no sorteio.**\n\nUse `/verificar` para ver seu status.',
                ephemeral=True
            )
            return
        
        # Validação de hashtag configurada
        if not db.data['config']['hashtag']:
            await interaction.response.send_message(
                '⚠️ **A hashtag do sorteio ainda não foi configurada.**\n\nAguarde os administradores.',
                ephemeral=True
            )
            return
        
        # Validação de hashtag correta
        if hashtag.lower() != db.data['config']['hashtag'].lower():
            await interaction.response.send_message(
                f'❌ **Hashtag incorreta!**\n\n**Hashtag correta:** {db.data["config"]["hashtag"]}\n**Você digitou:** {hashtag}\n\nTente novamente com a hashtag correta.',
                ephemeral=True
            )
            return
        
        # Validação detalhada do nome
        if not is_valid_name(nome):
            erros = []
            if any(char.isdigit() for char in nome):
                erros.append('• Não pode conter números (ex: 3rafael)')
            if len(nome) < 3:
                erros.append('• Muito curto (mínimo 3 letras)')
            if any(len(part) <= 2 for part in nome.split()):
                erros.append('• Nomes muito curtos não são aceitos (ex: li, jo)')
            if not any(c.isalpha() for c in nome):
                erros.append('• Deve conter letras')
            
            erro_msg = '❌ **Nome inválido!**\n\n'
            if erros:
                erro_msg += '\n'.join(erros)
            else:
                erro_msg += '• Use apenas seu nome real, sem caracteres especiais'
            erro_msg += '\n\nTente novamente com um nome válido.'
            
            await interaction.response.send_message(erro_msg, ephemeral=True)
            return
        
        # Validação detalhada do sobrenome
        if not is_valid_name(sobrenome):
            erros = []
            if any(char.isdigit() for char in sobrenome):
                erros.append('• Não pode conter números')
            if len(sobrenome) < 3:
                erros.append('• Muito curto (mínimo 3 letras)')
            if any(len(part) <= 2 for part in sobrenome.split()):
                erros.append('• Sobrenomes muito curtos não são aceitos (ex: li, da)')
            if not any(c.isalpha() for c in sobrenome):
                erros.append('• Deve conter letras')
            
            erro_msg = '❌ **Sobrenome inválido!**\n\n'
            if erros:
                erro_msg += '\n'.join(erros)
            else:
                erro_msg += '• Use apenas seu sobrenome real, sem caracteres especiais'
            erro_msg += '\n\nTente novamente com um sobrenome válido.'
            
            await interaction.response.send_message(erro_msg, ephemeral=True)
            return
        
        # Validação de nome duplicado
        if db.is_name_taken(nome, sobrenome):
            await interaction.response.send_message(
                f'❌ **Nome já utilizado!**\n\n**{nome} {sobrenome}** já foi registrado por outro participante.\n\nUse um nome diferente ou adicione algo para diferenciar.',
                ephemeral=True
            )
            return
        
        # Trava a hashtag após primeira inscrição
        if not db.data['config']['hashtag_locked']:
            db.lock_hashtag()
        
        await interaction.response.defer()
        
        try:
            message = await interaction.followup.send(f'{nome} {sobrenome}\n{hashtag}')
            
            member = interaction.guild.get_member(interaction.user.id)
            tickets = calculate_tickets(
                member,
                db.data['config']['bonus_roles'],
                db.data['config']['tag_enabled'],
                db.data['config']['server_tag'],
                db.data['config']['tag_quantity']
            )
            
            db.add_participant(user_id, nome, sobrenome, hashtag, str(message.id))
            db.update_tickets(user_id, tickets)
            
            await message.add_reaction('✅')
        except Exception as e:
            logging.error(f'Erro ao processar inscrição: {e}')
            await interaction.followup.send(
                '❌ **Erro ao processar sua inscrição.**\n\nTente novamente em alguns segundos.',
                ephemeral=True
            )

@tree.command(name='inscrever', description='Inscrever-se no sorteio')
async def inscrever(interaction: discord.Interaction):
    await interaction.response.send_modal(InscricaoModal())

@tree.command(name='verificar', description='Verificar seu status de inscrição')
async def verificar(interaction: discord.Interaction):
    user_id = str(interaction.user.id)
    
    if not db.is_registered(user_id):
        await interaction.response.send_message('Você não está inscrito no sorteio.', ephemeral=True)
        return
    
    participant = db.get_participant(user_id)
    total_tickets = get_total_tickets(participant['tickets'])
    tickets_list = format_tickets_list(participant['tickets'])
    
    response = f"**Status da Inscrição**\n\n"
    response += f"Nome: {participant['full_name']}\n"
    response += f"Total de fichas: {total_tickets}\n\n"
    response += f"**Fichas obtidas:**\n"
    for ticket in tickets_list:
        response += f"• {ticket}\n"
    
    await interaction.response.send_message(response, ephemeral=True)

@tree.command(name='ajuda', description='Listar comandos disponíveis')
async def ajuda(interaction: discord.Interaction):
    is_admin = interaction.user.guild_permissions.administrator
    
    response = '**Comandos Disponíveis**\n\n'
    response += '**Comandos Públicos:**\n'
    response += '`/inscrever` - Inscrever-se no sorteio\n'
    response += '`/verificar` - Verificar seu status de inscrição\n'
    response += '`/ajuda` - Mostrar esta mensagem\n'
    
    if is_admin:
        response += '\n**Comandos Administrativos:**\n'
        response += '`/hashtag` - Definir a hashtag oficial do sorteio\n'
        response += '`/tag` - Configurar verificação de tag do servidor\n'
        response += '`/fichas` - Adicionar fichas extras para cargos\n'
        response += '`/tirar` - Remover fichas extras de cargos\n'
        response += '`/lista` - Listar todos os participantes\n'
        response += '`/exportar` - Exportar lista de participantes\n'
        response += '`/atualizar` - Atualizar fichas dos participantes\n'
        response += '`/estatisticas` - Ver estatísticas do sorteio\n'
        response += '`/limpar` - Limpar inscrições e mensagens\n'
        response += '`/blacklist` - Gerenciar lista de bloqueios\n'
        response += '`/chat` - Controlar quem pode escrever no canal\n'
        response += '`/anunciar` - Enviar anúncio no canal\n'
    
    await interaction.response.send_message(response, ephemeral=True)

@tree.command(name='hashtag', description='[ADMIN] Definir a hashtag oficial do sorteio')
@app_commands.describe(hashtag='A hashtag do sorteio (ex: #Sorteio2025)')
@app_commands.default_permissions(administrator=True)
async def set_hashtag(interaction: discord.Interaction, hashtag: str):
    hashtag = hashtag.strip()
    
    if db.data['config']['hashtag_locked']:
        await interaction.response.send_message(
            'A hashtag não pode ser alterada após o início das inscrições.',
            ephemeral=True
        )
        return
    
    db.set_hashtag(hashtag)
    await interaction.response.send_message(f'Hashtag definida como: **{hashtag}**', ephemeral=True)

@tree.command(name='fichas', description='[ADMIN] Adicionar fichas extras para um cargo')
@app_commands.describe(
    cargo='Cargo que receberá ficha extra',
    quantidade='Quantidade de fichas extras (padrão: 1)'
)
@app_commands.default_permissions(administrator=True)
async def fichas(interaction: discord.Interaction, cargo: discord.Role, quantidade: int = 1):
    role_id = str(cargo.id)
    
    if role_id in db.data['config']['bonus_roles']:
        await interaction.response.send_message(
            f'O cargo **{cargo.name}** já está configurado para receber fichas extras. Use `/tirar` para remover primeiro.',
            ephemeral=True
        )
        return
    
    abbreviation = ''.join([word[0].upper() for word in cargo.name.split()[:2]])
    
    db.add_bonus_role(role_id, cargo.name, quantidade, abbreviation)
    
    await interaction.response.send_message(
        f'✅ Cargo **{cargo.name}** configurado!\n**Fichas extras:** +{quantidade}\n\nMembros com este cargo ganharão **+{quantidade} ficha{"s" if quantidade > 1 else ""}**.',
        ephemeral=True
    )

@tree.command(name='tirar', description='[ADMIN] Remover fichas extras de um cargo')
@app_commands.describe(cargo='Cargo a remover')
@app_commands.default_permissions(administrator=True)
async def tirar(interaction: discord.Interaction, cargo: discord.Role):
    role_id = str(cargo.id)
    
    if role_id not in db.data['config']['bonus_roles']:
        await interaction.response.send_message(
            f'O cargo **{cargo.name}** não está configurado para receber fichas extras.',
            ephemeral=True
        )
        return
    
    db.remove_bonus_role(role_id)
    await interaction.response.send_message(
        f'Cargo **{cargo.name}** removido da lista de fichas extras.',
        ephemeral=True
    )

@tree.command(name='tag', description='[ADMIN] Configurar verificação de tag do servidor')
@app_commands.describe(
    acao='Ação a executar',
    texto='Texto da tag a verificar (ex: VTH, ⚡)',
    quantidade='Quantidade de fichas que a TAG dá'
)
@app_commands.choices(acao=[
    app_commands.Choice(name='Ativar (ON)', value='on'),
    app_commands.Choice(name='Desativar (OFF)', value='off'),
    app_commands.Choice(name='Ver Status', value='status')
])
@app_commands.default_permissions(administrator=True)
async def tag(interaction: discord.Interaction, acao: str, texto: str = None, quantidade: int = 1):
    if acao == 'status':
        qty = db.data['config']['tag_quantity']
        status = f"🟢 **Ativada** - Tag atual: **{db.data['config']['server_tag']}** (+{qty} ficha(s))" if db.data['config']['tag_enabled'] else '🔴 **Desativada**'
        
        await interaction.response.send_message(
            f"**Status da Verificação de Tag:**\n{status}\n\n**Como funciona:**\nQuando ativada, participantes que tiverem a tag configurada no nome ou nickname ganham +{qty} ficha(s) extra(s).",
            ephemeral=True
        )
        return
    
    if acao == 'on':
        if not texto:
            await interaction.response.send_message(
                '❌ Você precisa especificar o texto da tag ao ativar.\n**Exemplo:** `/tag acao:on texto:VTH quantidade:1`',
                ephemeral=True
            )
            return
        
        db.set_tag_enabled(True, texto, quantidade)
        
        await interaction.response.send_message(
            f'✅ **Verificação de tag ativada!**\n\n**Tag configurada:** {texto}\n**Fichas por TAG:** {quantidade}\n\nParticipantes com esta tag no nome ou nickname ganharão +{quantidade} ficha(s) extra(s).\n\n💡 Use `/atualizar` para recalcular as fichas de participantes já inscritos.',
            ephemeral=True
        )
    elif acao == 'off':
        tag_anterior = db.data['config']['server_tag']
        db.set_tag_enabled(False, None)
        
        await interaction.response.send_message(
            f'🔴 **Verificação de tag desativada.**\n\nTag anterior: {tag_anterior or "Nenhuma"}\n\n💡 Use `/atualizar` para recalcular as fichas dos participantes.',
            ephemeral=True
        )

@tree.command(name='lista', description='[ADMIN] Listar todos os participantes')
@app_commands.describe(tipo='Tipo de lista')
@app_commands.choices(tipo=[
    app_commands.Choice(name='Sem fichas', value='simples'),
    app_commands.Choice(name='Com fichas', value='detalhada')
])
@app_commands.default_permissions(administrator=True)
async def lista(interaction: discord.Interaction, tipo: str = 'simples'):
    participants = db.get_all_participants()
    
    if not participants:
        await interaction.response.send_message('Nenhum participante inscrito ainda.', ephemeral=True)
        return
    
    participants.sort(key=lambda p: p['full_name'])
    
    response = ''
    
    if tipo == 'detalhada':
        for p in participants:
            abbrev_name = abbreviate_name(p['first_name'], p['last_name'])
            response += f"{abbrev_name}\n"
            
            for role_name, role_data in p['tickets'].get('roles', {}).items():
                for i in range(role_data['quantity']):
                    response += f"{abbrev_name} {role_data['abbreviation']}\n"
            
            if p['tickets'].get('tag'):
                for i in range(p['tickets']['tag']):
                    response += f"{abbrev_name} TAG\n"
    else:
        for p in participants:
            response += f"{p['full_name']}\n"
    
    if len(response) > 2000:
        chunks = [response[i:i+1900] for i in range(0, len(response), 1900)]
        await interaction.response.send_message(chunks[0], ephemeral=True)
        for chunk in chunks[1:]:
            await interaction.followup.send(chunk, ephemeral=True)
    else:
        await interaction.response.send_message(response or 'Lista vazia', ephemeral=True)

@tree.command(name='exportar', description='[ADMIN] Exportar lista de participantes')
@app_commands.describe(tipo='Tipo de exportação')
@app_commands.choices(tipo=[
    app_commands.Choice(name='Sem fichas', value='simples'),
    app_commands.Choice(name='Com fichas', value='detalhada')
])
@app_commands.default_permissions(administrator=True)
async def exportar(interaction: discord.Interaction, tipo: str):
    participants = db.get_all_participants()
    
    if not participants:
        await interaction.response.send_message('Nenhum participante inscrito ainda.', ephemeral=True)
        return
    
    await interaction.response.defer(ephemeral=True)
    
    participants.sort(key=lambda p: p['full_name'])
    
    content = ''
    
    if tipo == 'simples':
        for p in participants:
            content += f"{p['full_name']}\n"
    else:
        for p in participants:
            abbrev_name = abbreviate_name(p['first_name'], p['last_name'])
            content += f"{abbrev_name}\n"
            
            for role_name, role_data in p['tickets'].get('roles', {}).items():
                for i in range(role_data['quantity']):
                    content += f"{abbrev_name} {role_data['abbreviation']}\n"
            
            if p['tickets'].get('tag'):
                for i in range(p['tickets']['tag']):
                    content += f"{abbrev_name} TAG\n"
    
    filename = f'participantes_{interaction.user.id}.txt'
    
    try:
        with open(filename, 'w', encoding='utf-8') as f:
            f.write(content)
        
        await interaction.followup.send(
            f'✅ Lista exportada com {len(participants)} participante(s):',
            file=discord.File(filename),
            ephemeral=True
        )
    except Exception as e:
        logging.error(f'Erro ao exportar: {e}')
        await interaction.followup.send('Erro ao exportar a lista.', ephemeral=True)
    finally:
        if os.path.exists(filename):
            os.remove(filename)

@tree.command(name='atualizar', description='[ADMIN] Atualizar fichas de todos os participantes')
@app_commands.default_permissions(administrator=True)
async def atualizar(interaction: discord.Interaction):
    await interaction.response.defer(ephemeral=True)
    
    participants = db.get_all_participants()
    updated = 0
    
    for participant in participants:
        try:
            member = interaction.guild.get_member(int(participant['user_id']))
            if member:
                new_tickets = calculate_tickets(
                    member,
                    db.data['config']['bonus_roles'],
                    db.data['config']['tag_enabled'],
                    db.data['config']['server_tag'],
                    db.data['config']['tag_quantity']
                )
                
                db.update_tickets(participant['user_id'], new_tickets)
                updated += 1
        except Exception as e:
            logging.error(f"Erro ao atualizar participante {participant['user_id']}: {e}")
    
    await interaction.followup.send(f'Fichas atualizadas para {updated} participante(s).', ephemeral=True)

@tree.command(name='estatisticas', description='[ADMIN] Ver estatísticas do sorteio')
@app_commands.default_permissions(administrator=True)
async def estatisticas(interaction: discord.Interaction):
    stats = db.get_statistics()
    
    response = '**Estatísticas do Sorteio**\n\n'
    response += f"Total de inscritos: {stats['total_participants']}\n"
    response += f"Total de fichas: {stats['total_tickets']}\n\n"
    
    if stats['tickets_by_role']:
        response += '**Fichas por cargo:**\n'
        for role_name, count in stats['tickets_by_role'].items():
            response += f"• {role_name}: {count} participante(s)\n"
        response += '\n'
    
    if stats['tickets_by_tag'] > 0:
        response += f"Participantes com TAG: {stats['tickets_by_tag']}\n"
    
    await interaction.response.send_message(response, ephemeral=True)

@tree.command(name='blacklist', description='[ADMIN] Gerenciar blacklist')
@app_commands.describe(
    acao='Ação a realizar',
    usuario='Usuário (para banir/desbanir)',
    motivo='Motivo do banimento'
)
@app_commands.choices(acao=[
    app_commands.Choice(name='Banir', value='banir'),
    app_commands.Choice(name='Desbanir', value='desbanir'),
    app_commands.Choice(name='Lista', value='lista')
])
@app_commands.default_permissions(administrator=True)
async def blacklist(interaction: discord.Interaction, acao: str, usuario: discord.User = None, motivo: str = None):
    if acao == 'lista':
        blacklist_data = db.get_blacklist()
        if not blacklist_data:
            await interaction.response.send_message(
                '📋 **Lista de Banimentos:** Vazia\n\nNenhum usuário foi banido.',
                ephemeral=True
            )
            return
        
        response = '📋 **Lista de Banimentos:**\n\n'
        for u in blacklist_data:
            motivo_ban = u.get('reason', 'Sem motivo especificado')
            from datetime import datetime
            data = datetime.fromisoformat(u['added_at']).strftime('%d/%m/%Y')
            response += f"• **{u['username']}**\n  └ ID: {u['user_id']}\n  └ Motivo: {motivo_ban}\n  └ Data: {data}\n\n"
        
        await interaction.response.send_message(response, ephemeral=True)
        return
    
    if not usuario:
        await interaction.response.send_message('❌ Você precisa especificar um usuário para esta ação.', ephemeral=True)
        return
    
    user_id = str(usuario.id)
    
    if acao == 'banir':
        if not motivo or not motivo.strip():
            await interaction.response.send_message(
                '❌ Você precisa especificar um motivo para banir o usuário.\n**Exemplo:** `/blacklist acao:banir usuario:@usuario motivo:Comportamento inadequado`',
                ephemeral=True
            )
            return
        
        if db.is_blacklisted(user_id):
            await interaction.response.send_message(f'{usuario.name} já está banido.', ephemeral=True)
            return
        
        db.add_to_blacklist(user_id, usuario.name, motivo)
        
        if db.is_registered(user_id):
            participant = db.get_participant(user_id)
            try:
                message = await interaction.channel.fetch_message(int(participant['message_id']))
                await message.delete()
            except Exception as e:
                logging.error(f'Erro ao deletar mensagem: {e}')
            db.remove_participant(user_id)
        
        await interaction.response.send_message(
            f'🚫 **{usuario.name}** foi banido.\n**Motivo:** {motivo}',
            ephemeral=True
        )
    
    elif acao == 'desbanir':
        if not db.is_blacklisted(user_id):
            await interaction.response.send_message(f'{usuario.name} não está banido.', ephemeral=True)
            return
        
        db.remove_from_blacklist(user_id)
        
        await interaction.response.send_message(
            f'✅ **{usuario.name}** foi desbanido e pode se inscrever novamente.',
            ephemeral=True
        )

@tree.command(name='limpar', description='[ADMIN] Limpar inscrições e mensagens')
@app_commands.default_permissions(administrator=True)
async def limpar(interaction: discord.Interaction):
    view = discord.ui.View()
    
    async def limpar_inscricoes_callback(button_interaction: discord.Interaction):
        if button_interaction.user.id != interaction.user.id:
            await button_interaction.response.send_message('Apenas quem executou o comando pode confirmar.', ephemeral=True)
            return
        
        await button_interaction.response.defer()
        
        participants = db.get_all_participants()
        
        for p in participants:
            try:
                message = await interaction.channel.fetch_message(int(p['message_id']))
                await message.delete()
            except Exception as e:
                logging.error(f"Erro ao deletar mensagem {p['message_id']}: {e}")
        
        db.clear_participants()
        
        await interaction.edit_original_response(
            content=f"{len(participants)} inscrição(ões) removida(s). Configurações mantidas.",
            view=None
        )
    
    async def apagar_tudo_callback(button_interaction: discord.Interaction):
        if button_interaction.user.id != interaction.user.id:
            await button_interaction.response.send_message('Apenas quem executou o comando pode confirmar.', ephemeral=True)
            return
        
        await button_interaction.response.defer()
        
        participants = db.get_all_participants()
        
        for p in participants:
            try:
                message = await interaction.channel.fetch_message(int(p['message_id']))
                await message.delete()
            except Exception as e:
                logging.error(f"Erro ao deletar mensagem {p['message_id']}: {e}")
        
        db.clear_all()
        
        await interaction.edit_original_response(
            content='Todas as inscrições e configurações foram apagadas.',
            view=None
        )
    
    limpar_btn = discord.ui.Button(label='Confirmar limpeza', style=discord.ButtonStyle.danger)
    limpar_btn.callback = limpar_inscricoes_callback
    
    apagar_btn = discord.ui.Button(label='Apagar tudo', style=discord.ButtonStyle.danger)
    apagar_btn.callback = apagar_tudo_callback
    
    view.add_item(limpar_btn)
    view.add_item(apagar_btn)
    
    await interaction.response.send_message(
        '**Atenção!**\n\n• **Confirmar limpeza**: Remove inscrições e mensagens, mantém configurações (hashtag, cargos)\n• **Apagar tudo**: Remove tudo, incluindo configurações',
        view=view,
        ephemeral=True
    )

@tree.command(name='chat', description='[ADMIN] Controlar quem pode escrever no canal')
@app_commands.describe(
    acao='Ativar ou desativar bloqueio do chat',
    canal='Canal onde aplicar o bloqueio (deixe vazio para usar o canal atual)'
)
@app_commands.choices(acao=[
    app_commands.Choice(name='Ativar (ON)', value='on'),
    app_commands.Choice(name='Desativar (OFF)', value='off'),
    app_commands.Choice(name='Ver Status', value='status')
])
@app_commands.default_permissions(administrator=True)
async def chat(interaction: discord.Interaction, acao: str, canal: discord.TextChannel = None):
    if acao == 'status':
        if db.data['config']['chat_lock_enabled']:
            channel_id = db.data['config']['chat_lock_channel']
            channel = interaction.guild.get_channel(int(channel_id)) if channel_id else None
            channel_mention = channel.mention if channel else 'Canal não encontrado'
            await interaction.response.send_message(
                f'🔒 **Bloqueio de chat ativado**\n**Canal:** {channel_mention}\n\nApenas administradores e o bot podem escrever.',
                ephemeral=True
            )
        else:
            await interaction.response.send_message(
                '🔓 **Bloqueio de chat desativado**\n\nTodos podem escrever normalmente.',
                ephemeral=True
            )
        return
    
    if acao == 'on':
        target_channel = canal or interaction.channel
        db.set_chat_lock(True, str(target_channel.id))
        
        await interaction.response.send_message(
            f'🔒 **Bloqueio de chat ativado em {target_channel.mention}**\n\nApenas administradores e o bot podem enviar mensagens.\nOs comandos do bot funcionam normalmente.',
            ephemeral=True
        )
    
    elif acao == 'off':
        db.set_chat_lock(False)
        
        await interaction.response.send_message(
            '🔓 **Bloqueio de chat desativado**\n\nTodos podem escrever normalmente.',
            ephemeral=True
        )

@tree.command(name='anunciar', description='[ADMIN] Enviar anúncio no canal')
@app_commands.describe(
    mensagem='Texto do anúncio',
    embed='Enviar como embed estilizado',
    titulo='Título do embed',
    cor='Cor do embed em hexadecimal (ex: #FF0000)',
    imagem='Imagem ou vídeo para anexar'
)
@app_commands.default_permissions(administrator=True)
async def anunciar(interaction: discord.Interaction, mensagem: str, embed: bool = False, titulo: str = None, cor: str = None, imagem: discord.Attachment = None):
    await interaction.response.defer(ephemeral=True)
    
    try:
        if embed:
            discord_embed = discord.Embed(description=mensagem)
            
            if titulo:
                discord_embed.title = titulo
            if cor:
                color_hex = cor.lstrip('#')
                discord_embed.color = int(color_hex, 16)
            
            if imagem:
                if imagem.content_type and imagem.content_type.startswith('image/'):
                    discord_embed.set_image(url=imagem.url)
            
            content_data = {'embed': discord_embed}
            
            if imagem and imagem.content_type and imagem.content_type.startswith('video/'):
                content_data = {'embed': discord_embed, 'files': [await imagem.to_file()]}
            
            await interaction.channel.send(**content_data)
        else:
            content_data = {'content': mensagem}
            
            if imagem:
                content_data['files'] = [await imagem.to_file()]
            
            await interaction.channel.send(**content_data)
        
        await interaction.followup.send('✅ Anúncio enviado!', ephemeral=True)
    except Exception as e:
        logging.error(f'Erro ao enviar anúncio: {e}')
        await interaction.followup.send('❌ Erro ao enviar anúncio.', ephemeral=True)

@client.event
async def on_message(message):
    if message.author.bot:
        return
    
    if db.data['config']['chat_lock_enabled']:
        channel_id = db.data['config']['chat_lock_channel']
        
        if channel_id and str(message.channel.id) == channel_id:
            if not message.author.guild_permissions.administrator:
                try:
                    await message.delete()
                    await message.channel.send(
                        f'{message.author.mention}, apenas administradores podem escrever neste canal. Use `/inscrever` para participar do sorteio.',
                        delete_after=5
                    )
                except Exception as e:
                    logging.error(f'Erro ao deletar mensagem: {e}')

@client.event
async def on_ready():
    try:
        synced = await tree.sync()
        logging.info(f'✅ Bot {client.user.name} online e pronto!')
        logging.info(f'🔧 {len(synced)} comandos sincronizados')
        logging.info(f'🌐 Servidor HTTP rodando na porta {os.getenv("PORT", 5000)}')
    except Exception as e:
        logging.error(f'❌ Erro ao sincronizar comandos: {e}')

if __name__ == '__main__':
    token = os.getenv('BOT_TOKEN')
    
    if not token:
        logging.error('❌ ERRO: Token do bot não encontrado!')
        logging.error('Adicione a variável BOT_TOKEN nas variáveis de ambiente')
        exit(1)
    
    # Inicia servidor HTTP em thread separada
    Thread(target=run_http, daemon=True).start()
    logging.info('🚀 Iniciando bot Discord...')
    
    try:
        client.run(token)
    except Exception as e:
        logging.error(f'❌ Erro fatal ao executar bot: {e}')
        exit(1)
