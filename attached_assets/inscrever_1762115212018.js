const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const db = require('../database');
const { isValidName, calculateTickets } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('inscrever')
        .setDescription('Inscrever-se no sorteio')
        .addStringOption(option =>
            option.setName('nome')
                .setDescription('Seu primeiro nome')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sobrenome')
                .setDescription('Seu sobrenome')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('hashtag')
                .setDescription('Hashtag do sorteio')
                .setRequired(true)),

    async execute(interaction) {
        const nome = interaction.options.getString('nome').trim();
        const sobrenome = interaction.options.getString('sobrenome').trim();
        const hashtag = interaction.options.getString('hashtag').trim();
        const userId = interaction.user.id;

        if (db.isBlacklisted(userId)) {
            const blacklistInfo = db.blacklist.find(u => u.userId === userId);
            const motivoBan = blacklistInfo?.reason || 'Sem motivo especificado';
            await interaction.reply({
                content: `🚫 **Você está banido e não pode participar.**\n**Motivo:** ${motivoBan}`,
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (db.isRegistered(userId)) {
            await interaction.reply({
                content: 'Você já está inscrito no sorteio.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (!db.config.hashtag) {
            await interaction.reply({
                content: 'A hashtag do sorteio ainda não foi configurada. Aguarde os administradores.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (hashtag.toLowerCase() !== db.config.hashtag.toLowerCase()) {
            await interaction.reply({
                content: 'Hashtag incorreta. Verifique a hashtag oficial do sorteio.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (!isValidName(nome)) {
            await interaction.reply({
                content: 'Nome inválido. Use um nome real, sem números ou caracteres especiais.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (!isValidName(sobrenome)) {
            await interaction.reply({
                content: 'Sobrenome inválido. Use um sobrenome real, sem números ou caracteres especiais.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (db.isNameTaken(nome, sobrenome)) {
            await interaction.reply({
                content: 'Este nome já foi utilizado por outro participante.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        if (!db.config.hashtagLocked) {
            db.lockHashtag();
        }

        await interaction.deferReply();

        try {
            const publicMessage = await interaction.followUp({
                content: `${nome} ${sobrenome}\n${hashtag}`
            });

            const member = await interaction.guild.members.fetch(userId);
            const tickets = calculateTickets(
                member,
                db.config.bonusRoles,
                db.config.tagEnabled,
                db.config.serverTag,
                db.config.tagQuantity || 1
            );

            db.addParticipant(userId, nome, sobrenome, hashtag, publicMessage.id);
            db.updateTickets(userId, tickets);

            await publicMessage.react('✅');

        } catch (error) {
            console.error('Erro ao processar inscrição:', error);
            await interaction.followUp({
                content: 'Erro ao processar sua inscrição. Tente novamente.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};