/**
 * Email validation regex
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Strong password regex (at least 8 chars, 1 uppercase, 1 lowercase, 1 number)
 */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/

/**
 * Phone number regex for Indonesian format
 */
const PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{6,9}$/

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean
  message?: string
}

/**
 * Validate email address
 */
export function validateEmail(email: string): ValidationResult {
  if (!email.trim()) {
    return { isValid: false, message: 'Email is required' }
  }
  
  if (!EMAIL_REGEX.test(email)) {
    return { isValid: false, message: 'Please enter a valid email address' }
  }
  
  return { isValid: true }
}

/**
 * Validate password strength
 */
export function validatePassword(password: string): ValidationResult {
  if (!password) {
    return { isValid: false, message: 'Password is required' }
  }
  
  if (password.length < 8) {
    return { isValid: false, message: 'Password must be at least 8 characters long' }
  }
  
  if (!PASSWORD_REGEX.test(password)) {
    return { 
      isValid: false, 
      message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number' 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate confirm password
 */
export function validateConfirmPassword(password: string, confirmPassword: string): ValidationResult {
  if (!confirmPassword) {
    return { isValid: false, message: 'Please confirm your password' }
  }
  
  if (password !== confirmPassword) {
    return { isValid: false, message: 'Passwords do not match' }
  }
  
  return { isValid: true }
}

/**
 * Validate phone number
 */
export function validatePhone(phone: string): ValidationResult {
  if (!phone.trim()) {
    return { isValid: false, message: 'Phone number is required' }
  }
  
  if (!PHONE_REGEX.test(phone)) {
    return { isValid: false, message: 'Please enter a valid Indonesian phone number' }
  }
  
  return { isValid: true }
}

/**
 * Validate required field
 */
export function validateRequired(value: string, fieldName: string): ValidationResult {
  if (!value.trim()) {
    return { isValid: false, message: `${fieldName} is required` }
  }
  
  return { isValid: true }
}

/**
 * Validate minimum length
 */
export function validateMinLength(value: string, minLength: number, fieldName: string): ValidationResult {
  if (value.length < minLength) {
    return { 
      isValid: false, 
      message: `${fieldName} must be at least ${minLength} characters long` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate maximum length
 */
export function validateMaxLength(value: string, maxLength: number, fieldName: string): ValidationResult {
  if (value.length > maxLength) {
    return { 
      isValid: false, 
      message: `${fieldName} cannot be longer than ${maxLength} characters` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate numeric input
 */
export function validateNumeric(value: string, fieldName: string): ValidationResult {
  if (!/^\d+$/.test(value)) {
    return { isValid: false, message: `${fieldName} must contain only numbers` }
  }
  
  return { isValid: true }
}

/**
 * Validate minimum value
 */
export function validateMinValue(value: number, minValue: number, fieldName: string): ValidationResult {
  if (value < minValue) {
    return { 
      isValid: false, 
      message: `${fieldName} must be at least ${minValue}` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate URL
 */
export function validateUrl(url: string): ValidationResult {
  if (!url.trim()) {
    return { isValid: false, message: 'URL is required' }
  }
  
  try {
    new URL(url)
    return { isValid: true }
  } catch {
    return { isValid: false, message: 'Please enter a valid URL' }
  }
}

/**
 * Validate file size
 */
export function validateFileSize(file: File, maxSizeInMB: number): ValidationResult {
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024
  
  if (file.size > maxSizeInBytes) {
    return { 
      isValid: false, 
      message: `File size cannot exceed ${maxSizeInMB}MB` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate file type
 */
export function validateFileType(file: File, allowedTypes: string[]): ValidationResult {
  if (!allowedTypes.includes(file.type)) {
    return { 
      isValid: false, 
      message: `File type not allowed. Allowed types: ${allowedTypes.join(', ')}` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate bid amount
 */
export function validateBidAmount(bidAmount: number, currentHighestBid: number, minimumIncrement: number): ValidationResult {
  if (bidAmount <= 0) {
    return { isValid: false, message: 'Bid amount must be greater than zero' }
  }
  
  const minimumBid = currentHighestBid + minimumIncrement
  
  if (bidAmount < minimumBid) {
    return { 
      isValid: false, 
      message: `Bid amount must be at least ${minimumBid.toLocaleString('id-ID')}` 
    }
  }
  
  return { isValid: true }
}

/**
 * Validate multiple fields at once
 */
export function validateForm(validations: (() => ValidationResult)[]): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []
  
  validations.forEach(validation => {
    const result = validation()
    if (!result.isValid && result.message) {
      errors.push(result.message)
    }
  })
  
  return {
    isValid: errors.length === 0,
    errors
  }
}