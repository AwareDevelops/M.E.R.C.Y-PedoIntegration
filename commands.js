import PedoProtectionIntegration from './index.js';

/**
 * Command implementations for the Pedo Protection Integration
 * These commands will be available in Discord when the integration is installed
 */

export const commands = {
    checkmessages: {
        name: 'checkmessages',
        description: 'Check messages sent by a user in the server',
        options: [
            {
                name: 'user',
                description: 'The user to check messages for',
                type: 6, // USER type
                required: true
            },
            {
                name: 'days',
                description: 'Number of days to scan (default: 30)',
                type: 4, // INTEGER type
                required: false
            }
        ],
        async execute(interaction, integration) {
            const targetUser = interaction.options.getUser('user');
            const days = interaction.options.getInteger('days') || 30;

            await interaction.deferReply({ ephemeral: true });

            try {
                const results = await integration.scanUserMessages(
                    targetUser.id, 
                    interaction.guild.id, 
                    days
                );

                const riskLevel = results.averageConfidence > 0.7 ? 'HIGH' : 
                                results.averageConfidence > 0.4 ? 'MEDIUM' : 'LOW';
                const riskColor = results.averageConfidence > 0.7 ? '#ff0000' :
                                 results.averageConfidence > 0.4 ? '#ff9900' : '#00ff00';

                const embed = new EmbedBuilder()
                    .setColor(riskColor)
                    .setTitle(`📊 Message Analysis: ${targetUser.tag}`)
                    .addFields(
                        { name: '📝 Total Messages', value: results.totalMessages.toString(), inline: true },
                        { name: '⚠️ Flagged Messages', value: results.flaggedMessages.toString(), inline: true },
                        { name: '📈 Risk Level', value: riskLevel, inline: true },
                        { name: '🎯 Average Confidence', value: `${(results.averageConfidence * 100).toFixed(1)}%`, inline: true },
                        { name: '🕐 Scan Period', value: `${days} days`, inline: true },
                        { name: '🏷️ Detected Flags', value: results.flags.length > 0 ? [...new Set(results.flags)].join(', ') : 'None', inline: true }
                    )
                    .setTimestamp();

                if (results.flaggedMessages > 0) {
                    embed.addFields({
                        name: '🚨 Recommendation',
                        value: results.averageConfidence > 0.7 ? 
                            '**Consider immediate action** - High risk detected' :
                            '**Monitor closely** - Suspicious activity detected'
                    });
                }

                await interaction.editReply({ embeds: [embed] });
            } catch (error) {
                await interaction.editReply({
                    content: `❌ Error scanning messages: ${error.message}`
                });
            }
        }
    },

    serverscan: {
        name: 'serverscan',
        description: 'Perform a server-wide content scan',
        options: [
            {
                name: 'days',
                description: 'Number of days to scan (default: 7)',
                type: 4, // INTEGER type
                required: false
            },
            {
                name: 'threshold',
                description: 'Minimum confidence threshold (default: 0.5)',
                type: 10, // NUMBER type
                required: false
            }
        ],
        async execute(interaction, integration) {
            const days = interaction.options.getInteger('days') || 7;
            const threshold = interaction.options.getNumber('threshold') || 0.5;

            await interaction.deferReply({ ephemeral: true });

            try {
                const guild = interaction.guild;
                const scanResults = {
                    scannedUsers: 0,
                    flaggedUsers: 0,
                    totalMessages: 0,
                    flaggedMessages: 0,
                    highRiskUsers: []
                };

                // Get all members who have sent messages recently
                const activeMembers = new Set();
                const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));

                for (const [, channel] of guild.channels.cache.filter(c => c.isTextBased())) {
                    try {
                        const messages = await channel.messages.fetch({ limit: 100 });
                        messages.forEach(message => {
                            if (message.createdAt > cutoffDate && !message.author.bot) {
                                activeMembers.add(message.author.id);
                            }
                        });
                    } catch (error) {
                        // Channel might not be accessible
                    }
                }

                // Scan each active user
                for (const userId of activeMembers) {
                    try {
                        const user = await guild.members.fetch(userId);
                        if (!integration.isWhitelisted(user)) {
                            const userResults = await integration.scanUserMessages(userId, guild.id, days);
                            
                            scanResults.scannedUsers++;
                            scanResults.totalMessages += userResults.totalMessages;
                            scanResults.flaggedMessages += userResults.flaggedMessages;

                            if (userResults.averageConfidence >= threshold) {
                                scanResults.flaggedUsers++;
                                
                                if (userResults.averageConfidence >= 0.7) {
                                    scanResults.highRiskUsers.push({
                                        user: user.user,
                                        confidence: userResults.averageConfidence,
                                        flaggedCount: userResults.flaggedMessages
                                    });
                                }
                            }
                        }
                    } catch (error) {
                        // User might have left or be inaccessible
                    }
                }

                const embed = new EmbedBuilder()
                    .setColor(scanResults.highRiskUsers.length > 0 ? '#ff0000' : '#00ff00')
                    .setTitle('🔍 Server Security Scan Results')
                    .addFields(
                        { name: '👥 Users Scanned', value: scanResults.scannedUsers.toString(), inline: true },
                        { name: '⚠️ Flagged Users', value: scanResults.flaggedUsers.toString(), inline: true },
                        { name: '🚨 High Risk Users', value: scanResults.highRiskUsers.length.toString(), inline: true },
                        { name: '📝 Messages Analyzed', value: scanResults.totalMessages.toString(), inline: true },
                        { name: '🏷️ Flagged Messages', value: scanResults.flaggedMessages.toString(), inline: true },
                        { name: '📊 Detection Rate', value: `${((scanResults.flaggedMessages / scanResults.totalMessages) * 100).toFixed(2)}%`, inline: true }
                    )
                    .setFooter({ text: `Scan completed • ${days} days • Threshold: ${threshold}` })
                    .setTimestamp();

                if (scanResults.highRiskUsers.length > 0) {
                    const userList = scanResults.highRiskUsers
                        .slice(0, 10) // Limit to top 10
                        .map(u => `• ${u.user.tag} (${(u.confidence * 100).toFixed(1)}% - ${u.flaggedCount} flagged)`)
                        .join('\n');
                    
                    embed.addFields({
                        name: '🚨 High Risk Users (Top 10)',
                        value: userList
                    });
                }

                await interaction.editReply({ embeds: [embed] });
            } catch (error) {
                await interaction.editReply({
                    content: `❌ Error performing server scan: ${error.message}`
                });
            }
        }
    },

    userlist: {
        name: 'userlist',
        description: 'List all flagged users and their risk scores',
        options: [
            {
                name: 'sort',
                description: 'Sort order',
                type: 3, // STRING type
                required: false,
                choices: [
                    { name: 'Risk Score (High to Low)', value: 'risk_desc' },
                    { name: 'Risk Score (Low to High)', value: 'risk_asc' },
                    { name: 'Recently Flagged', value: 'recent' }
                ]
            }
        ],
        async execute(interaction, integration) {
            const sortBy = interaction.options.getString('sort') || 'risk_desc';

            await interaction.deferReply({ ephemeral: true });

            try {
                const flaggedUsers = integration.getFlaggedUsers(interaction.guild.id);
                
                if (flaggedUsers.length === 0) {
                    return interaction.editReply({
                        content: '✅ No flagged users found in this server.'
                    });
                }

                // Sort users based on selection
                switch (sortBy) {
                    case 'risk_asc':
                        flaggedUsers.sort((a, b) => a.confidence - b.confidence);
                        break;
                    case 'recent':
                        flaggedUsers.sort((a, b) => b.flaggedAt - a.flaggedAt);
                        break;
                    default: // risk_desc
                        flaggedUsers.sort((a, b) => b.confidence - a.confidence);
                }

                const userList = flaggedUsers.slice(0, 20).map((flaggedUser, index) => {
                    const riskLevel = flaggedUser.confidence > 0.7 ? '🔴 HIGH' :
                                     flaggedUser.confidence > 0.4 ? '🟡 MED' : '🟢 LOW';
                    return `${index + 1}. <@${flaggedUser.userId}> - ${riskLevel} (${(flaggedUser.confidence * 100).toFixed(1)}%)`;
                }).join('\n');

                const embed = new EmbedBuilder()
                    .setColor('#ff9900')
                    .setTitle('📋 Flagged Users List')
                    .setDescription(userList)
                    .addFields(
                        { name: '📊 Total Flagged', value: flaggedUsers.length.toString(), inline: true },
                        { name: '🔴 High Risk', value: flaggedUsers.filter(u => u.confidence > 0.7).length.toString(), inline: true },
                        { name: '🟡 Medium Risk', value: flaggedUsers.filter(u => u.confidence > 0.4 && u.confidence <= 0.7).length.toString(), inline: true }
                    )
                    .setFooter({ text: 'Showing top 20 users • Use /checkmessages for detailed analysis' })
                    .setTimestamp();

                await interaction.editReply({ embeds: [embed] });
            } catch (error) {
                await interaction.editReply({
                    content: `❌ Error retrieving user list: ${error.message}`
                });
            }
        }
    }
};