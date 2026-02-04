# Pedo Protection Integration

A comprehensive security integration for M.E.R.C.Y that provides advanced content monitoring and user verification to protect Discord servers from inappropriate content involving minors.

## Features

### 🛡️ Real-Time Content Monitoring
- **AI-Powered Analysis**: Uses OpenAI GPT models for sophisticated content detection
- **Pattern Matching**: Advanced regex patterns for immediate flagging
- **Confidence Scoring**: Sophisticated scoring system to minimize false positives
- **Automatic Actions**: Configurable thresholds for automatic moderation

### 🔍 User Analysis Tools
- **Message History Scanning**: Analyze user's complete message history
- **Server-Wide Scanning**: Comprehensive security audits across entire servers
- **Risk Assessment**: Detailed risk profiles for flagged users
- **Trend Analysis**: Track patterns over time

### 🔐 Security Features
- **Sandboxed Execution**: Runs in isolated environment for maximum security
- **Encrypted Data Storage**: All sensitive data is encrypted at rest
- **Audit Logging**: Complete audit trail of all actions
- **Whitelist System**: Configurable user and role whitelists

## Installation

1. Add the repository URL in M.E.R.C.Y integrations: `https://github.com/mercy-security/pedo-protection-integration`
2. Configure the required environment variables:
   - `OPENAI_API_KEY`: Your OpenAI API key for content analysis
   - `PEDO_BOT_TOKEN`: Dedicated bot token for protection operations

## Commands

### `/checkmessages`
Analyze a specific user's message history for inappropriate content.

**Parameters:**
- `user` (required): The user to analyze
- `days` (optional): Number of days to scan (default: 30)

**Example:**
```
/checkmessages user:@SuspiciousUser days:7
```

### `/serverscan`
Perform a comprehensive security scan across the entire server.

**Parameters:**
- `days` (optional): Number of days to scan (default: 7)
- `threshold` (optional): Minimum confidence threshold (default: 0.5)

**Example:**
```
/serverscan days:14 threshold:0.6
```

### `/userlist`
Display all flagged users with their risk scores.

**Parameters:**
- `sort` (optional): Sort order for the list

**Example:**
```
/userlist sort:risk_desc
```

## Configuration

### Monitoring Settings
```json
{
  "monitoring": {
    "enabled": true,
    "confidence_threshold": 0.7,
    "auto_ban_threshold": 0.9,
    "scan_history_days": 30
  }
}
```

### Notification Settings
```json
{
  "notifications": {
    "alert_channel": "123456789012345678",
    "admin_dm": true,
    "webhook_url": "https://discord.com/api/webhooks/..."
  }
}
```

### Whitelist Configuration
```json
{
  "whitelist": {
    "users": ["123456789012345678"],
    "roles": ["987654321098765432"]
  }
}
```

## Security Measures

### Content Analysis
The integration uses multiple layers of content analysis:

1. **Pattern Matching**: Immediate detection of known suspicious patterns
2. **AI Analysis**: OpenAI GPT models for contextual understanding
3. **Behavioral Analysis**: User history and pattern recognition
4. **Confidence Scoring**: Sophisticated scoring to minimize false positives

### Privacy Protection
- All content analysis is performed locally
- No message content is stored permanently
- Only confidence scores and metadata are retained
- Full GDPR compliance

### Access Control
- Administrator-only command access
- Role-based permission system
- Configurable whitelist protection
- Audit logging for accountability

## Detection Methodology

The integration employs a multi-layered approach:

### 1. Pattern Recognition
- Suspicious conversation starters
- Age-related inquiries
- Private meeting requests
- Inappropriate relationship terms

### 2. AI Content Analysis
- Contextual understanding using GPT models
- Sentiment analysis for predatory behavior
- Language pattern recognition
- Intent classification

### 3. Behavioral Analysis
- Message frequency patterns
- User interaction analysis
- Historical behavior scoring
- Cross-reference with known patterns

## Response Actions

Based on confidence scores, the system can:

### Low Confidence (0.3-0.5)
- Flag for manual review
- Add to monitoring list
- Log for trend analysis

### Medium Confidence (0.5-0.7)
- Delete message
- Notify administrators
- Increase monitoring level

### High Confidence (0.7-0.9)
- Delete message immediately
- Alert all administrators
- Add to high-risk list
- Recommend immediate action

### Critical Confidence (0.9+)
- Automatic ban (if enabled)
- Emergency admin notifications
- Full activity log generation
- Report to authorities (where applicable)

## Legal Compliance

This integration is designed with legal compliance in mind:
- GDPR compliant data handling
- COPPA compliance for minor protection
- Audit trails for legal proceedings
- Secure evidence preservation

## Support

For support, feature requests, or reporting issues:
- GitHub Issues: [Report an Issue](https://github.com/mercy-security/pedo-protection-integration/issues)
- Discord Support: [Join our server](https://discord.gg/mercy-security)
- Email: security@mercy-bot.com

## Contributing

We welcome contributions to improve the protection capabilities:
1. Fork the repository
2. Create a feature branch
3. Submit a pull request with detailed description
4. Ensure all tests pass

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This integration is designed to assist in content moderation but should not be the sole method of protection. Human oversight and judgment remain essential for effective community safety.