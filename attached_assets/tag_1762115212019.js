
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tag')
        .setDescription('[ADMIN] Configurar verificação de tag do servidor')
        .addStringOption(option =>
            option.setName('acao')
                .setDescription('Ação a executar')
                .setRequired(true)
                .addChoices(
                    { name: 'Ativar (ON)', value: 'on' },
                    { name: 'Desativar (OFF)', value: 'off' },
                    { name: 'Ver Status', value: 'status' }
                ))
        .addStringOption(option =>
            option.setName('texto')
                .setDescription('Texto da tag a verificar (ex: VTH, ⚡) - necessário ao ativar')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('quantidade')
                .setDescription('Quantidade de fichas que a TAG dá (padrão: 1)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(10))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const acao = interaction.options.getString('acao');
        const texto = interaction.options.getString('texto');

        if (acao === 'status') {
            const quantidade = db.config.tagQuantity || 1;
            const status = db.config.tagEnabled 
                ? `🟢 **Ativada** - Tag atual: **${db.config.serverTag}** (+${quantidade} ficha(s))` 
                : '🔴 **Desativada**';
            
            await interaction.reply({ 
                content: `**Status da Verificação de Tag:**\n${status}\n\n**Como funciona:**\nQuando ativada, participantes que tiverem a tag configurada no nome ou nickname ganham +${quantidade} ficha(s) extra(s).`,
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        if (acao === 'on') {
            if (!texto) {
                await interaction.reply({ 
                    content: '❌ Você precisa especificar o texto da tag ao ativar.\n**Exemplo:** `/tag acao:on texto:VTH quantidade:1`', 
                    flags: MessageFlags.Ephemeral 
                });
                return;
            }

            const quantidade = interaction.options.getInteger('quantidade') || 1;
            db.setTagEnabled(true, texto, quantidade);

            await interaction.reply({ 
                content: `✅ **Verificação de tag ativada!**\n\n**Tag configurada:** ${texto}\n**Fichas por TAG:** ${quantidade}\n\nParticipantes com esta tag no nome ou nickname ganharão +${quantidade} ficha(s) extra(s).\n\n💡 Use \`/atualizar\` para recalcular as fichas de participantes já inscritos.`, 
                flags: MessageFlags.Ephemeral 
            });
        } else if (acao === 'off') {
            const tagAnterior = db.config.serverTag;
            db.setTagEnabled(false, null);

            await interaction.reply({ 
                content: `🔴 **Verificação de tag desativada.**\n\nTag anterior: ${tagAnterior || 'Nenhuma'}\n\n💡 Use \`/atualizar\` para recalcular as fichas dos participantes.`, 
                flags: MessageFlags.Ephemeral 
            });
        }
    }
};
