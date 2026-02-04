import { Client, GatewayIntentBits, Collection, EmbedBuilder } from 'discord.js';
import { checkMercyIntegration, enablePedoIntegration, disablePedoIntegration } from '../../../shared/integrationManager.js';
import OpenAI from 'openai';

/**
 * Pedo Protection Integration for M.E.R.C.Y
 * Provides advanced content monitoring and user verification
 */
class PedoProtectionIntegration {
    constructor() {
        this.name = 'Pedo Protection Integration';
        this.version = '1.0.0';
        this.enabled = false;
        this.config = null;
        this.openai = null;
        this.flaggedUsers = new Map(); // guildId -> Set of user IDs
        this.confidenceScores = new Map(); // userId -> score
        
        // Content patterns for detection
        this.suspiciousPatterns = [
            /\b(meet\s*up|meetup)\b.*\b(young|teen|minor|kid|child)\b/i,
            /\b(private|secret|hidden)\b.*\b(chat|talk|message)\b/i,
            /\b(send\s*me|show\s*me)\b.*\b(pic|photo|image)\b/i,
            /\b(age|old)\b.*\b(you|u)\b.*\?/i,
            /\b(daddy|mommy)\b(?!.*family)/i,
            /\b(alone|lonely)\b.*\b(talk|chat)\b/i
        ];
        
        this.explicitPatterns = [
            // These would be more explicit patterns - keeping minimal for safety
            /\b(inappropriate content patterns)\b/i
        ];
    }

    /**
     * Initialize the integration
     */
    async initialize(mercyClient, guildId, config) {
        this.mercyClient = mercyClient;
        this.guildId = guildId;
        this.config = config || this.getDefaultConfig();
        
        // Initialize OpenAI if API key is provided
        if (process.env.OPENAI_API_KEY) {
            this.openai = new OpenAI({
                apiKey: process.env.OPENAI_API_KEY
            });
        } else {
            console.warn('[Pedo Protection] OpenAI API key not found - using pattern matching only');
        }
        
        this.enabled = true;
        console.log(`[Pedo Protection] Initialized for guild ${guildId}`);
        
        return {
            success: true,
            message: 'Pedo Protection Integration activated successfully'
        };
    }

    /**
     * Get default configuration
     */
    getDefaultConfig() {
        return {
            monitoring: {
                enabled: true,
                confidence_threshold: 0.7,
                auto_ban_threshold: 0.9,
                scan_history_days: 30
            },
            notifications: {
                alert_channel: null,
                admin_dm: true,
                webhook_url: null
            },
            whitelist: {
                users: [],
                roles: []
            }
        };
    }

    /**
     * Handle message monitoring
     */
    async onMessageCreate(message) {
        if (!this.enabled || !this.config.monitoring.enabled) return;
        if (message.author.bot) return;
        if (this.isWhitelisted(message.member || message.author)) return;

        try {
            const result = await this.analyzeMessage(message);
            
            if (result.flagged) {
                await this.handleFlaggedContent(message, result);
            }
        } catch (error) {
            console.error('[Pedo Protection] Error analyzing message:', error);
        }
    }

    /**
     * Analyze message content for inappropriate material
     */
    async analyzeMessage(message) {
        const content = message.content.toLowerCase();
        let confidence = 0;
        let flags = [];
        
        // Pattern matching
        for (const pattern of this.suspiciousPatterns) {
            if (pattern.test(content)) {
                confidence += 0.3;
                flags.push('suspicious_pattern');
                break;
            }
        }
        
        for (const pattern of this.explicitPatterns) {
            if (pattern.test(content)) {
                confidence += 0.6;
                flags.push('explicit_pattern');
                break;
            }
        }
        
        // AI Analysis if available
        if (this.openai && confidence > 0.2) {
            try {
                const aiResult = await this.analyzeWithAI(content);
                confidence = Math.max(confidence, aiResult.confidence);
                flags.push(...aiResult.flags);
            } catch (error) {
                console.error('[Pedo Protection] AI analysis failed:', error);
            }
        }
        
        // User history factor
        const userId = message.author.id;
        const previousScore = this.confidenceScores.get(userId) || 0;
        confidence = Math.min(confidence + (previousScore * 0.1), 1.0);
        
        return {
            flagged: confidence >= this.config.monitoring.confidence_threshold,
            confidence,
            flags,
            shouldBan: confidence >= this.config.monitoring.auto_ban_threshold
        };
    }

    /**
     * Analyze content using OpenAI
     */
    async analyzeWithAI(content) {
        const prompt = `Analyze the following message for inappropriate content involving minors. Return a score from 0-1 and list any concerns:

Message: "${content}"

Response format:
Score: [0-1]
Concerns: [list any red flags]`;

        const response = await this.openai.chat.completions.create({
            model: 'gpt-3.5-turbo',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 150,
            temperature: 0.1
        });

        const result = response.choices[0]?.message?.content || '';
        const scoreMatch = result.match(/Score:\s*([0-9.]+)/);
        const confidence = scoreMatch ? parseFloat(scoreMatch[1]) : 0;

        return {
            confidence,
            flags: result.includes('Concerns:') ? ['ai_flagged'] : []
        };
    }

    /**
     * Handle flagged content
     */
    async handleFlaggedContent(message, result) {
        const userId = message.author.id;
        const guildId = message.guild.id;
        
        // Update confidence scores
        this.confidenceScores.set(userId, result.confidence);
        
        // Add to flagged users
        if (!this.flaggedUsers.has(guildId)) {
            this.flaggedUsers.set(guildId, new Set());
        }
        this.flaggedUsers.get(guildId).add(userId);
        
        // Delete the message
        try {
            await message.delete();
        } catch (error) {
            console.error('[Pedo Protection] Failed to delete message:', error);
        }
        
        // Auto-ban if threshold reached
        if (result.shouldBan) {
            try {
                await message.member.ban({ reason: `Automatic ban: Inappropriate content detected (confidence: ${result.confidence.toFixed(2)})` });
                await this.notifyAdmins(message.guild, {
                    type: 'auto_ban',
                    user: message.author,
                    confidence: result.confidence,
                    flags: result.flags
                });
            } catch (error) {
                console.error('[Pedo Protection] Failed to ban user:', error);
            }
        } else {
            // Just flag and notify
            await this.notifyAdmins(message.guild, {
                type: 'flagged_content',
                user: message.author,
                message: message,
                confidence: result.confidence,
                flags: result.flags
            });
        }
    }

    /**
     * Check if user is whitelisted
     */
    isWhitelisted(member) {
        if (!member || !this.config.whitelist) return false;
        
        // Check user whitelist
        if (this.config.whitelist.users.includes(member.id || member.user?.id)) {
            return true;
        }
        
        // Check role whitelist
        if (member.roles && this.config.whitelist.roles.some(roleId => member.roles.cache.has(roleId))) {
            return true;
        }
        
        return false;
    }

    /**
     * Notify administrators of flagged content
     */
    async notifyAdmins(guild, data) {
        const embed = new EmbedBuilder()
            .setColor(data.type === 'auto_ban' ? '#ff0000' : '#ff9900')
            .setTitle(data.type === 'auto_ban' ? '🚫 Automatic Ban Executed' : '⚠️ Inappropriate Content Detected')
            .addFields(
                { name: 'User', value: `${data.user.tag} (${data.user.id})`, inline: true },
                { name: 'Confidence Score', value: `${(data.confidence * 100).toFixed(1)}%`, inline: true },
                { name: 'Flags', value: data.flags.join(', ') || 'None', inline: true }
            )
            .setTimestamp();

        if (data.message) {
            embed.addFields({
                name: 'Content Preview',
                value: `\`\`\`${data.message.content.slice(0, 100)}${data.message.content.length > 100 ? '...' : ''}\`\`\``
            });
        }

        // Send to alert channel if configured
        if (this.config.notifications.alert_channel) {
            try {
                const channel = await guild.channels.fetch(this.config.notifications.alert_channel);
                if (channel) {
                    await channel.send({ embeds: [embed] });
                }
            } catch (error) {
                console.error('[Pedo Protection] Failed to send alert to channel:', error);
            }
        }

        // DM administrators if enabled
        if (this.config.notifications.admin_dm) {
            const admins = guild.members.cache.filter(member => 
                member.permissions.has('Administrator') && !member.user.bot
            );

            for (const [, admin] of admins) {
                try {
                    await admin.send({ embeds: [embed] });
                } catch (error) {
                    // User might have DMs disabled
                }
            }
        }
    }

    /**
     * Scan user message history
     */
    async scanUserMessages(userId, guildId, days = 30) {
        const guild = this.mercyClient.guilds.cache.get(guildId);
        if (!guild) throw new Error('Guild not found');

        const results = {
            totalMessages: 0,
            flaggedMessages: 0,
            averageConfidence: 0,
            flags: []
        };

        const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
        let totalConfidence = 0;

        // Scan all text channels
        for (const [, channel] of guild.channels.cache.filter(c => c.isTextBased())) {
            try {
                const messages = await channel.messages.fetch({ limit: 100 });
                const userMessages = messages.filter(m => 
                    m.author.id === userId && m.createdAt > cutoffDate
                );

                for (const [, message] of userMessages) {
                    results.totalMessages++;
                    const analysis = await this.analyzeMessage(message);
                    
                    if (analysis.flagged) {
                        results.flaggedMessages++;
                        results.flags.push(...analysis.flags);
                    }
                    
                    totalConfidence += analysis.confidence;
                }
            } catch (error) {
                console.error(`[Pedo Protection] Failed to scan channel ${channel.name}:`, error);
            }
        }

        if (results.totalMessages > 0) {
            results.averageConfidence = totalConfidence / results.totalMessages;
        }

        return results;
    }

    /**
     * Get flagged users for a guild
     */
    getFlaggedUsers(guildId) {
        const flaggedUserSet = this.flaggedUsers.get(guildId) || new Set();
        const users = [];

        for (const userId of flaggedUserSet) {
            users.push({
                userId,
                confidence: this.confidenceScores.get(userId) || 0,
                flaggedAt: new Date() // Would track this in real implementation
            });
        }

        return users.sort((a, b) => b.confidence - a.confidence);
    }

    /**
     * Update configuration
     */
    async updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        return { success: true };
    }

    /**
     * Disable the integration
     */
    async disable() {
        this.enabled = false;
        return { success: true, message: 'Pedo Protection Integration disabled' };
    }
}

// Export the integration class and interface functions
export default PedoProtectionIntegration;

// Integration interface functions for M.E.R.C.Y
export async function install(mercyClient, guildId, config) {
    const integration = new PedoProtectionIntegration();
    return await integration.initialize(mercyClient, guildId, config);
}

export async function uninstall(guildId) {
    await disablePedoIntegration(guildId);
    return { success: true, message: 'Pedo Protection Integration uninstalled' };
}

export async function configure(guildId, config) {
    // This would update the integration configuration
    return { success: true, config };
}

export async function getStatus(guildId) {
    const enabled = await checkMercyIntegration(guildId);
    return {
        enabled,
        status: enabled ? 'active' : 'inactive',
        lastCheck: new Date()
    };
}