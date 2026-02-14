# Finvo Backend

## Setup

1. Install dependencies
2. Create `.env` based on `.env.example`
3. Run the server

```bash
npm run dev
```

## API

### POST /register

```json
{
  "onChainAddress": "0xabc...",
  "kyc": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "dateOfBirth": "1990-01-01",
    "countryOfResidence": "US",
    "nationality": "US",
    "idType": "passport",
    "idNumber": "AB123456"
  },
  "kyb": {
    "companyName": "Acme Corporation",
    "registrationNumber": "12345678",
    "taxId": "XX-XXXXXXX",
    "country": "US",
    "companyType": "LLC",
    "incorporationDate": "2010-05-20",
    "businessAddress": "123 Main St, Suite 100, New York, NY 10001",
    "website": "https://www.example.com"
  }
}
```

Response:

```json
{
  "onChainAddress": "0xabc...",
  "status": "submitted"
}
```

### GET /kyc-status?address=0xabc...

Response:

```json
{
  "onChainAddress": "0xabc...",
  "status": "submitted"
}
```

### GET /profile?address=0xabc...

Response:

```json
{
  "onChainAddress": "0xabc...",
  "status": "submitted",
  "personalInfo": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com"
  },
  "companyInfo": {
    "companyName": "Acme Corporation",
    "registrationNumber": "12345678",
    "taxId": "12-3456789",
    "country": "US",
    "companyType": "LLC",
    "incorporationDate": "2010-05-20",
    "businessAddress": "123 Main St, Suite 100, New York, NY 10001",
    "website": "https://www.example.com"
  },
  "balances": [
    {
      "token": "0x20c000000000000000000000f65a2a382cca2824",
      "balance": "80000000000",
      "name": "NoviToken",
      "symbol": "NTK",
      "currency": "USD",
      "decimals": 6
    }
  ]
}
```

### PATCH /admin/status

Header:

`x-api-key: <ADMIN_API_KEY>`

```json
{
  "onChainAddress": "0xabc...",
  "status": "approved"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "onChainAddress": "0xabc...",
    "status": "approved"
  }
}
```
