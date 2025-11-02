const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('limpar')
        .setDescription('[ADMIN] Limpar inscrições e mensagens')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('limpar_inscricoes')
                    .setLabel('Confirmar limpeza')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('apagar_tudo')
                    .setLabel('Apagar tudo')
                    .setStyle(ButtonStyle.Danger)
            );

        const response = await interaction.reply({
            content: '**Atenção!**\n\n• **Confirmar limpeza**: Remove inscrições e mensagens, mantém configurações (hashtag, cargos)\n• **Apagar tudo**: Remove tudo, incluindo configurações',
            components: [row],
            flags: MessageFlags.Ephemeral
        });

        const collector = response.createMessageComponentCollector({ time: 60000 });

        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) {
                await i.reply({ content: 'Apenas quem executou o comando pode confirmar.', flags: MessageFlags.Ephemeral });
                return;
            }

            await i.deferUpdate();

            if (i.customId === 'limpar_inscricoes') {
                const participants = db.getAllParticipants();
                
                for (const p of participants) {
                    try {
                        const message = await interaction.channel.messages.fetch(p.messageId);
                        await message.delete();
                    } catch (error) {
                        console.error(`Erro ao deletar mensagem ${p.messageId}:`, error);
                    }
                }

                db.clearParticipants();

                await interaction.editReply({
                    content: `${participants.length} inscrição(ões) removida(s). Configurações mantidas.`,
                    components: []
                });

            } else if (i.customId === 'apagar_tudo') {
                const participants = db.getAllParticipants();
                
                for (const p of participants) {
                    try {
                        const message = await interaction.channel.messages.fetch(p.messageId);
                        await message.delete();
                    } catch (error) {
                        console.error(`Erro ao deletar mensagem ${p.messageId}:`, error);
                    }
                }

                db.clearAll();

                await interaction.editReply({
                    content: 'Todas as inscrições e configurações foram apagadas.',
                    components: []
                });
            }

            await interaction.deleteReply();
        });

        collector.on('end', collected => {
            if (collected.size === 0) {
                interaction.editReply({ content: 'Tempo esgotado. Operação cancelada.', components: [] }).catch(() => {});
            }
        });
    }
};
