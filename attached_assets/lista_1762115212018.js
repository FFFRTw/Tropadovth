const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');
const { getTotalTickets } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lista')
        .setDescription('[ADMIN] Listar todos os participantes')
        .addStringOption(option =>
            option.setName('tipo')
                .setDescription('Tipo de lista')
                .setRequired(false)
                .addChoices(
                    { name: 'Sem fichas', value: 'simples' },
                    { name: 'Com fichas', value: 'detalhada' }
                ))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const tipo = interaction.options.getString('tipo') || 'simples';
        const participants = db.getAllParticipants();

        if (participants.length === 0) {
            await interaction.reply({ 
                content: 'Nenhum participante inscrito ainda.', 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        participants.sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));

        let response = '';

        if (tipo === 'detalhada') {
            for (const p of participants) {
                response += `${p.fullName}\n`;
                
                const roleNames = Object.keys(p.tickets.roles || {});
                for (let i = 1; i <= roleNames.length; i++) {
                    response += `${p.fullName} - Ficha ${i}\n`;
                }
                
                if (p.tickets.tag) {
                    response += `${p.fullName} - TAG\n`;
                }
                
                response += '\n';
            }
        } else {
            participants.forEach(p => {
                response += `${p.fullName}\n`;
            });
        }

        if (response.length > 2000) {
            const chunks = response.match(/[\s\S]{1,1900}/g) || [];
            await interaction.reply({ content: chunks[0], flags: MessageFlags.Ephemeral });
            for (let i = 1; i < chunks.length; i++) {
                await interaction.followUp({ content: chunks[i], flags: MessageFlags.Ephemeral });
            }
        } else {
            await interaction.reply({ content: response || 'Lista vazia', flags: MessageFlags.Ephemeral });
        }
    }
};
