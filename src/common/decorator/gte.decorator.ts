import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ async: false })
export class IsGTEConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    const [otherName] = args.constraints as [string];
    const other = (args.object as Record<string, unknown>)[otherName];
    return typeof value === 'number' && typeof other === 'number'
      ? value >= other
      : false;
  }

  defaultMessage(args: ValidationArguments) {
    const [otherName] = args.constraints as [string];
    return `${args.property} must be greater than or equal to ${otherName}`;
  }
}

// Greater Or Equal
export function IsGTE(
  otherName: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isGTE',
      target: object.constructor,
      propertyName,
      constraints: [otherName],
      options: validationOptions,
      validator: IsGTEConstraint,
    });
  };
}
