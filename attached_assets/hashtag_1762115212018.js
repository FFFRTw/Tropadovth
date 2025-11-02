const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hashtag')
        .setDescription('[ADMIN] Definir a hashtag oficial do sorteio')
        .addStringOption(option =>
            option.setName('hashtag')
                .setDescription('A hashtag do sorteio (ex: #Sorteio2025)')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const hashtag = interaction.options.getString('hashtag').trim();

        if (db.config.hashtagLocked) {
            await interaction.reply({ 
                content: 'A hashtag não pode ser alterada após o início das inscrições.', 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        db.setHashtag(hashtag);

        await interaction.reply({ 
            content: `Hashtag definida como: **${hashtag}**`, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
