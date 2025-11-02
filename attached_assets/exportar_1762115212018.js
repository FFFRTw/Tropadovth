const { SlashCommandBuilder, PermissionFlagsBits, AttachmentBuilder, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('exportar')
        .setDescription('[ADMIN] Exportar lista de participantes')
        .addStringOption(option =>
            option.setName('tipo')
                .setDescription('Tipo de exportação')
                .setRequired(true)
                .addChoices(
                    { name: 'Sem fichas', value: 'simples' },
                    { name: 'Com fichas', value: 'detalhada' }
                ))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const tipo = interaction.options.getString('tipo');
        const participants = db.getAllParticipants();

        if (participants.length === 0) {
            await interaction.reply({ 
                content: 'Nenhum participante inscrito ainda.', 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        participants.sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));

        let content = '';

        if (tipo === 'simples') {
            participants.forEach(p => {
                content += `${p.fullName}\n`;
            });
        } else {
            for (const p of participants) {
                content += `${p.fullName}\n`;
                
                const roleNames = Object.keys(p.tickets.roles || {});
                for (let i = 1; i <= roleNames.length; i++) {
                    content += `${p.fullName} - Ficha ${i}\n`;
                }
                
                if (p.tickets.tag) {
                    content += `${p.fullName} - TAG\n`;
                }
                
                content += '\n';
            }
        }

        const buffer = Buffer.from(content, 'utf-8');
        const attachment = new AttachmentBuilder(buffer, { name: 'participantes.txt' });

        await interaction.reply({ 
            content: `Lista exportada com ${participants.length} participante(s).`,
            files: [attachment], 
            flags: MessageFlags.Ephemeral 
        });
    }
};
